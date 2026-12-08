/**
 * dsh-remote-relay — adapter from a raw `ws` socket to the small surface the
 * plugin uses:
 *   send(obj)          JSON text frame
 *   sendRaw(buffer)    binary frame (GUI splice payloads)
 *   onMessage(cb)      cb(text | Buffer) — text for JSON frames, Buffer for binary
 *   bufferedAmount()   bytes still queued on the socket (send backpressure)
 *   onError(cb)        ws 'error'（必须有人监听，否则是进程级未捕获异常）
 *   onClose(cb), close()
 */
export function adaptSocket(raw) {
  const end = {
    open: raw.readyState === 1,
    send(obj) {
      if (raw.readyState !== 1) return
      raw.send(JSON.stringify(obj))
    },
    sendRaw(buffer) {
      if (raw.readyState !== 1) return
      raw.send(buffer, { binary: true })
    },
    sendText(text) {
      if (raw.readyState !== 1) return
      raw.send(text)
    },
    /** 尚未写出到 socket 的字节数（ws 的 bufferedAmount），供发送侧做背压。 */
    bufferedAmount() {
      return typeof raw.bufferedAmount === 'number' ? raw.bufferedAmount : 0
    },
    onMessage(handler) {
      const listener = (data, isBinary) => {
        try {
          handler(isBinary ? data : String(data))
        } catch {
          // A listener bug must never crash the host process.
        }
      }
      raw.on('message', listener)
      return () => raw.off('message', listener)
    },
    onClose(handler) {
      const listener = () => {
        try { handler() } catch { /* contained */ }
      }
      raw.on('close', listener)
      return () => raw.off('close', listener)
    },
    /**
     * ws 的 error 事件（超限帧、协议错误等）：没有监听器的 error 会变成进程级未捕获异常，
     * 所以凡是拿到真实 ws 的地方都要接一个。pipe 端没有这个方法，调用方用 `onError?.()`。
     */
    onError(handler) {
      const listener = (error) => {
        try { handler(error) } catch { /* contained */ }
      }
      raw.on('error', listener)
      return () => raw.off('error', listener)
    },
    close() {
      try { raw.close(1000) } catch { raw.terminate() }
    },
    raw,
  }
  raw.on('close', () => { end.open = false })
  return end
}
