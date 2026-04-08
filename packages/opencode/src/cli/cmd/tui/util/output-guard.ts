import type { TerminalImageRender } from "./terminal-image-render"

export namespace OutputGuard {
  type Item = {
    stream: "stdout" | "stderr"
    data: string | Uint8Array
    encoding?: BufferEncoding
  }

  type CB = (err?: Error) => void

  function done(input?: unknown, next?: unknown) {
    if (typeof next === "function") return next
    if (typeof input === "function") return input
  }

  export function start() {
    const list: Item[] = []
    const stdout = process.stdout.write.bind(process.stdout)
    const stderr = process.stderr.write.bind(process.stderr)

    const out: TerminalImageRender.Out = {
      columns: process.stdout.columns,
      write(chunk, cb?: CB | BufferEncoding, next?: CB) {
        if (typeof cb === "string") return stdout(chunk, cb, next)
        return stdout(chunk, cb)
      },
    }

    const patch = (stream: NodeJS.WriteStream, kind: "stdout" | "stderr"): typeof process.stdout.write => {
      const write = ((chunk: string | Uint8Array, cb?: BufferEncoding | CB, next?: CB) => {
        const fn = done(cb, next)
        list.push({
          stream: kind,
          data: chunk,
          encoding: typeof cb === "string" ? cb : undefined,
        })
        if (fn) queueMicrotask(() => fn())
        return true
      }) as typeof process.stdout.write

      stream.write = write
      return write
    }

    const sout = patch(process.stdout, "stdout")
    const serr = patch(process.stderr, "stderr")

    return {
      out,
      stop(flush = true) {
        if (process.stdout.write === sout) process.stdout.write = stdout as typeof process.stdout.write
        if (process.stderr.write === serr) process.stderr.write = stderr as typeof process.stderr.write
        if (!flush) return
        for (const item of list) {
          const write = item.stream === "stdout" ? stdout : stderr
          if (item.encoding) write(item.data, item.encoding)
          else write(item.data)
        }
      },
    }
  }
}
