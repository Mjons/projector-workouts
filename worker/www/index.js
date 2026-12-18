// Sends every www.burntout.app address to the same address on burntout.app.
export default {
  fetch(req) {
    const u = new URL(req.url);
    u.protocol = 'https:';
    u.hostname = 'burntout.app';
    u.port = '';
    return Response.redirect(u.toString(), 301);
  }
};
