import { describe, expect, test } from "bun:test"
import { TerminalImageRender } from "../../../src/cli/cmd/tui/util/terminal-image-render"

describe("terminal image render", () => {
  test("supports kitty only for png", () => {
    expect(TerminalImageRender.supports({ mode: "kitty", mime: "image/png" })).toBe(true)
    expect(TerminalImageRender.supports({ mode: "kitty", mime: "image/jpeg" })).toBe(false)
  })

  test("supports iterm for bitmap images", () => {
    expect(TerminalImageRender.supports({ mode: "iterm1337", mime: "image/jpeg" })).toBe(true)
    expect(TerminalImageRender.supports({ mode: "none", mime: "image/png" })).toBe(false)
  })

  test("chunks kitty payloads", () => {
    const data = "A".repeat(5000)
    const seq = TerminalImageRender.sequence({
      mode: "kitty",
      mime: "image/png",
      url: `data:image/png;base64,${data}`,
    })

    expect(seq).toContain("a=T,f=100,m=1")
    expect(seq).toContain("m=0")
  })

  test("adds width hint to iterm renders", () => {
    const seq = TerminalImageRender.sequence({
      mode: "iterm1337",
      mime: "image/jpeg",
      name: "photo.jpg",
      url: "data:image/jpeg;base64,QUJD",
      cols: 90,
    })

    expect(seq).toContain("File=inline=1")
    expect(seq).toContain("width=86")
    expect(seq).toContain("name=")
  })
})
