import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useWebSocket } from "../useWebSocket";

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readyState = 0;
  sent: string[] = [];

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = 3;
  }

  simulateOpen() {
    this.readyState = 1;
    this.onopen?.();
  }

  simulateMessage(data: object) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}

vi.stubGlobal("WebSocket", MockWebSocket);

describe("useWebSocket", () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
  });

  it("sends auth message on connect", () => {
    renderHook(() =>
      useWebSocket({ token: "test-jwt", onMessage: vi.fn() })
    );

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();

    expect(ws.sent).toHaveLength(1);
    expect(JSON.parse(ws.sent[0])).toEqual({ type: "auth", token: "test-jwt" });
  });

  it("calls onMessage for incoming messages", () => {
    const onMessage = vi.fn();
    renderHook(() => useWebSocket({ token: "jwt", onMessage }));

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();
    ws.simulateMessage({ type: "auth_ok" });
    ws.simulateMessage({ type: "chat_token", token: "Hello" });

    expect(onMessage).toHaveBeenCalledWith({ type: "chat_token", token: "Hello" });
  });
});
