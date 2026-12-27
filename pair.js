import QR from "qrcode";
export function localOnly(req) {
  return req.socket.remoteAddress === "127.0.0.1" &&
    req.headers.host === "127.0.0.1:3000" &&
    (!req.headers.origin || req.headers.origin === "http://127.0.0.1:3000");
}
export async function pair(req,res,urls) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'none'")
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  if(!localOnly(req)||req.method!=='GET')return res.writeHead(403).end()
  res.setHeader('Content-Type','text/html; charset=utf-8')
  const cards=await Promise.all(urls.map(async url=>{
    const img=await QR.toDataURL(url,{width:320,margin:4})
    return '<article><b>'+new URL(url).hostname+'</b><img alt="QR TouchRail" src="'+img+'"><code>'+url+'</code></article>'
  }))
  res.end(`<!doctype html><html lang="vi"><meta charset="utf-8"><title>TouchRail · Ghép nối</title>
  <style>body{background:#0c1016;color:#eef3ff;font:17px system-ui;text-align:center;padding:4vh 3vw}h1,b{color:#b9ff76}article{display:inline-block;vertical-align:top;width:320px;border-radius:22px;padding:24px;margin:10px;background:#1a202a}img{display:block;margin:16px auto;border-radius:8px}code{overflow-wrap:anywhere;font-size:14px}</style>
  <h1>TouchRail · Ghép nối iPhone</h1>
  <p>Quét mã của địa chỉ IPv4 cùng mạng Wi-Fi với iPhone. Giữ kín mã và đường dẫn này.</p>
  ${cards.join('')||'<p>Không tìm thấy IPv4 mạng riêng. Kết nối PC với mạng LAN rồi khởi động lại TouchRail.</p>'}
  <p>Đóng tab sau khi kết nối. Thoát TouchRail để thu hồi mã.</p></html>`)
}
