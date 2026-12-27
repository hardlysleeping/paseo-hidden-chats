import React from "react";
import { Platform } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

jest.mock("@getpaseo/plugin", () => ({ defineSettings: (definition) => definition }));
jest.mock("@getpaseo/plugin/client", () => ({
  useSettings: (doc) => mockSettings[doc.id],
  useHosts: () => [
    { serverId: "a", label: "Home" },
    { serverId: "b", label: "Work" },
  ],
  useWorkspaces: ({ where } = {}) => mockRows.filter(where ?? (() => true)).map((row) => row.ref),
  useWorkspace: (ref) => mockRows.find((row) => row.ref.key === ref.key),
  usePaseo: () => ({ workspaces: { ref: mockRef } }),
}));
jest.mock("@getpaseo/plugin/client/ui", () => {
  const { FlatList, TextInput, Pressable } = require("react-native");
  return {
    FlatList,
    TextInput,
    useToast: () => mockToast,
    SidebarFooterIcon: ({ label, onPress }) => <Pressable accessibilityLabel={label} onPress={onPress} />,
  };
});

const mockToast = { show: jest.fn(), error: jest.fn() };
const mockRef = jest.fn();
const mockSettings = {};
const tag = "paseo-hidden-chats.hidden";
const mockRows = ["a", "b"].map((hostId) => ({
  ref: { hostId, id: "1", key: hostId + ":1" },
  title: hostId === "a" ? "Public" : "Private",
  metadata: { [tag]: hostId === "b" },
}));
const props = {
  theme: { colors: {} },
  active: { workspace: mockRows[0].ref },
  navigation: { openWorkspace: jest.fn() },
};

function setup(platform) {
  Platform.OS = platform;
  const { default: contribute } = require("../index.client");
  const register = jest.fn(() => jest.fn());
  const sidebarView = { isActive: jest.fn(() => true), subscribe: jest.fn(() => jest.fn()) };
  const cleanup = contribute({
    sidebarView,
    addSidebarView: register,
    addSidebarFooterIcon: register,
    addSettingsScreen: register,
    addCommandCenterItem: register,
    addWorkspaceRowBadgeItem: register,
  });
  const components = Object.fromEntries(register.mock.calls.map(([item]) => [item.id, item.Component]));
  return { components, cleanup, register, sidebarView };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSettings.pin = { status: "ready", values: { pin: "1234" } };
  mockSettings.view = {
    status: "ready",
    revision: "r1",
    values: { view: "hidden", locked: false },
    save: jest.fn(async (values) => {
      mockSettings.view.values = values;
      return true;
    }),
  };
  mockRows[0].metadata = {};
  mockRows[1].metadata = { [tag]: true };
});

if (TEST_PLATFORM !== "web")
  describe(TEST_PLATFORM, () => {
    let Sidebar, Eye, Lock, plugin;
    beforeAll(() => {
      plugin = setup(TEST_PLATFORM);
      ({ "hidden-chats": Sidebar, eye: Eye, lock: Lock } = plugin.components);
    });
    afterAll(() => plugin.cleanup());

    test("the visibility toggle filters live tags and the PIN blocks revealing them", async () => {
      const openPopover = jest.fn();
      const tree = () => (
        <>
          <Sidebar {...props} />
          <Eye />
          <Lock openPopover={openPopover} />
        </>
      );
      const { rerender, getByText } = render(tree());
      expect(screen.queryByText("Private")).toBeNull();
      for (const mode of ["revealed", "only", "hidden", "revealed"]) {
        await act(async () => fireEvent.press(screen.getByLabelText(/^Chat visibility:/)));
        rerender(tree());
        expect(mockSettings.view.values.view).toBe(mode);
        expect(!!screen.queryByText("Private")).toBe(mode !== "hidden");
        expect(!!screen.queryByText("Public")).toBe(mode !== "only");
      }
      await act(async () => fireEvent.press(screen.getByLabelText("Lock hidden chats")));
      rerender(tree());
      expect(screen.queryByLabelText(/^Chat visibility:/)).toBeNull();
      expect(screen.queryByText("Private")).toBeNull();
      fireEvent.press(screen.getByLabelText("Unlock hidden chats"));
      const Popover = openPopover.mock.calls[0][0];
      const close = jest.fn();
      const popup = render(<Popover theme={props.theme} close={close} />);
      await act(async () => fireEvent.changeText(screen.getByLabelText("PIN"), "wrong"));
      await act(async () => fireEvent.press(screen.getByText("Unlock")));
      expect(mockSettings.view.values.locked).toBe(true);
      expect(screen.getByText(/doesn't match/)).toBeTruthy();
      await act(async () => fireEvent.changeText(screen.getByLabelText("PIN"), "1234"));
      await act(async () => fireEvent.press(screen.getByText("Unlock")));
      expect(close).toHaveBeenCalled();
      popup.unmount();
      rerender(tree());
      expect(mockSettings.view.values.locked).toBe(false);
      expect(getByText("Private")).toBeTruthy();
    });

    test("tap navigates and long press patches only the correct host", async () => {
      mockSettings.view.values.view = "revealed";
      const setMetadata = jest.fn();
      mockRef.mockReturnValue({ setMetadata });
      const { rerender } = render(<Sidebar {...props} />);
      fireEvent.press(screen.getByText("Public"));
      expect(props.navigation.openWorkspace).toHaveBeenCalledWith(mockRows[0].ref);
      await act(async () => fireEvent(screen.getByText("Private"), "longPress"));
      expect(mockRef).toHaveBeenLastCalledWith(mockRows[1].ref);
      expect(setMetadata).toHaveBeenLastCalledWith({ [tag]: null });
      mockRows[1].metadata = {};
      rerender(<Sidebar {...props} />);
      expect(screen.queryByText("Hidden")).toBeNull();
      await act(async () => fireEvent(screen.getByText("Public"), "longPress"));
      expect(mockRef).toHaveBeenLastCalledWith(mockRows[0].ref);
      expect(setMetadata).toHaveBeenLastCalledWith({ [tag]: true });
      expect(props.navigation.openWorkspace).toHaveBeenCalledTimes(1);
      setMetadata.mockRejectedValueOnce(new Error("offline"));
      await act(async () => fireEvent(screen.getByText("Public"), "longPress"));
      expect(mockToast.error).toHaveBeenCalled();
    });

    test("loading or failed PIN reads never expose tagged workspaces", () => {
      mockSettings.view.values.view = "only";
      mockSettings.pin.status = "loading";
      const { rerender } = render(<Sidebar {...props} />);
      expect(screen.queryByText("Private")).toBeNull();
      mockSettings.pin.status = "error";
      rerender(<Sidebar {...props} />);
      expect(screen.queryByText("Private")).toBeNull();
    });

    test("the default phone sidebar offers no misleading lock or visibility toggle", () => {
      plugin.sidebarView.isActive.mockReturnValue(false);
      const { toJSON } = render(
        <>
          <Eye />
          <Lock />
        </>,
      );
      expect(toJSON()).toBeNull();
    });
  });

if (TEST_PLATFORM === "web")
  test("web keeps the built-in sidebar and cleans up its registrations", () => {
    const { components, cleanup, register } = setup("web");
    expect(components.hidden).toBeDefined();
    expect(components["hidden-chats"]).toBeUndefined();
    const style = { textContent: "", remove: jest.fn() };
    global.document = {
      getElementById: () => style,
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    const Eye = components.eye;
    const { rerender, unmount } = render(<Eye />);
    expect(style.textContent).toContain("sidebar-workspace-row-b:1");
    mockSettings.view.values.view = "revealed";
    rerender(<Eye />);
    expect(style.textContent).toBe("");
    mockSettings.view.values.locked = true;
    rerender(<Eye />);
    expect(style.textContent).toContain("sidebar-workspace-row-b:1");
    unmount();
    expect(style.remove).toHaveBeenCalled();
    delete global.document;
    cleanup();
    for (const result of register.mock.results) expect(result.value).toHaveBeenCalledTimes(1);
  });
