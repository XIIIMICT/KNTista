// happy-dom registration for bun test. Bun keeps its native fetch primitives,
// so Headers, Request, Response and DOMException are left untouched.
import { Window } from "happy-dom";

const domWindow = new Window();

Object.defineProperties(globalThis, {
    window: { configurable: true, value: domWindow, writable: true },
    document: { configurable: true, value: domWindow.document, writable: true },
    navigator: { configurable: true, value: domWindow.navigator, writable: true },
    Element: { configurable: true, value: domWindow.Element, writable: true },
    HTMLElement: { configurable: true, value: domWindow.HTMLElement, writable: true },
    HTMLInputElement: { configurable: true, value: domWindow.HTMLInputElement, writable: true },
    HTMLButtonElement: { configurable: true, value: domWindow.HTMLButtonElement, writable: true },
    Node: { configurable: true, value: domWindow.Node, writable: true },
    NodeFilter: { configurable: true, value: domWindow.NodeFilter, writable: true },
    MutationObserver: { configurable: true, value: domWindow.MutationObserver, writable: true },
    ResizeObserver: { configurable: true, value: domWindow.ResizeObserver, writable: true },
    FocusEvent: { configurable: true, value: domWindow.FocusEvent, writable: true },
    InputEvent: { configurable: true, value: domWindow.InputEvent, writable: true },
    KeyboardEvent: { configurable: true, value: domWindow.KeyboardEvent, writable: true },
    requestAnimationFrame: {
        configurable: true,
        value: domWindow.requestAnimationFrame.bind(domWindow),
        writable: true,
    },
    cancelAnimationFrame: {
        configurable: true,
        value: domWindow.cancelAnimationFrame.bind(domWindow),
        writable: true,
    },
});
