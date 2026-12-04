/**
 * The website is published as static files by ForkLaunch website hosting,
 * which does not let the app set response headers, and browsers ignore
 * `frame-ancestors` in a `<meta>` policy. So the page itself refuses to run
 * inside another site's frame: it asks the browser to load it as the top
 * page, and renders nothing interactive while framed (so a framing page
 * cannot overlay its buttons and forms).
 */
export function isFramed(win: Pick<Window, 'self' | 'top'> = window): boolean {
  try {
    return win.top !== win.self;
  } catch {
    // Reading `top` across origins can throw: that alone means we are framed.
    return true;
  }
}

/** Returns true when the page may render; otherwise breaks out of the frame. */
export function guardAgainstFraming(win: Window = window): boolean {
  if (!isFramed(win)) return true;
  try {
    if (win.top) win.top.location.href = win.location.href;
  } catch {
    // A sandboxed or cross-origin frame cannot navigate its parent; the page
    // still stays blank below.
  }
  return false;
}
