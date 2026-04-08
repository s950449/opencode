import { describe, expect, test } from "bun:test"
import { TerminalImage } from "../../../src/cli/cmd/tui/util/terminal-image"

describe("terminal image capability", () => {
  test("returns none when policy is off", () => {
    expect(TerminalImage.detect({ caps: { kitty_graphics: true }, policy: "off" })).toEqual({
      mode: "none",
      reason: "disabled",
    })
  })

  test("returns none when policy is force_ascii", () => {
    expect(TerminalImage.detect({ caps: { sixel: true }, policy: "force_ascii" })).toEqual({
      mode: "none",
      reason: "ascii",
    })
  })

  test("disables protocol mode in multiplexer", () => {
    expect(TerminalImage.detect({ caps: { kitty_graphics: true }, env: { TMUX: "1" } })).toEqual({
      mode: "none",
      reason: "multiplexer",
    })
  })

  test("prefers kitty graphics when available", () => {
    expect(TerminalImage.detect({ caps: { kitty_graphics: true, sixel: true } })).toEqual({
      mode: "kitty",
      reason: "kitty_graphics",
    })
  })

  test("uses sixel when kitty graphics is unavailable", () => {
    expect(TerminalImage.detect({ caps: { sixel: true } })).toEqual({
      mode: "sixel",
      reason: "sixel",
    })
  })

  test("falls back to iTerm OSC 1337 via TERM_PROGRAM", () => {
    expect(TerminalImage.detect({ caps: {}, env: { TERM_PROGRAM: "iTerm.app" } })).toEqual({
      mode: "iterm1337",
      reason: "osc1337",
    })
  })

  test("falls back to WezTerm OSC compatibility", () => {
    expect(TerminalImage.detect({ caps: {}, env: { TERM_PROGRAM: "WezTerm" } })).toEqual({
      mode: "iterm1337",
      reason: "osc1337",
    })
  })

  test("returns unsupported when nothing matches", () => {
    expect(TerminalImage.detect({ caps: {} })).toEqual({
      mode: "none",
      reason: "unsupported",
    })
  })
})
