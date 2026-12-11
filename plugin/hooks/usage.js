// Wingg: hands the plan's limits to the Wingg app after each answer (issue #57). Claude Code gives them to this mod
// in `session.measure`; nothing is read from a login, a key or a cookie, and nothing leaves the Mac. Without the app
// the post fails in about 2 ms and nothing else happens (spike #272, B5).
//
// The host `wingg.invalid` never resolves: a Claude Code version that ignores `socketPath` posts nothing anywhere.

let socketPath

async function socket($) {
  if (socketPath !== undefined) return socketPath
  const custom = await $.env.get('WINGG_USAGE_SOCKET')
  const home = await $.env.get('HOME')
  socketPath = custom ? custom : home ? home + '/Library/Application Support/Wingg/usage.sock' : null
  return socketPath
}

/** @type {import('claude-code').Register} */
export const register = on => {
  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    try {
      const limits = Array.isArray(e.rateLimits) ? e.rateLimits : []
      const path = limits.length > 0 ? await socket($) : null
      if (path) {
        // Not awaited: a listener that never answers must not hold the turn (spike B5).
        $.http
          .fetch('http://wingg.invalid/usage', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ v: 1, agent: 'claude', rateLimits: limits }),
            socketPath: path,
            timeoutMs: 2000,
          })
          .catch(() => {})
      }
    } catch (error) {
      // A mod error must never reach the user's session.
    }
    return result
  })
}
