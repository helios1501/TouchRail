# TouchRail 0.2.1 beta — Windows 11 x64 & iPhone
TouchRail biến iPhone thành trackpad và thanh công cụ cho Windows. [GitHub Actions](https://github.com/helios1501/TouchRail/actions/workflows/windows.yml) · [Code signing policy](SIGNING.md) · [Privacy policy](PRIVACY.md) · [MIT](LICENSE)

Bản beta chưa được SignPath cấp chứng thư. Bản build unsigned có thể bị Smart App Control chặn. Không tắt bảo vệ Windows.

## Chạy không cần source

1. Chọn một bản. Portable tự giải nén vào thư mục tạm rồi chạy. Setup cài theo tài khoản, tạo shortcut Start và có tùy chọn mở cùng Windows hoặc cài extension VS Code. Đóng TouchRail cũ trước khi chạy, cập nhật hoặc gỡ. Hai bản dùng chung %APPDATA%\TouchRail và TCP 3000. Chưa ký số, SmartScreen có thể cảnh báo.
2. Dùng Wi-Fi riêng tin cậy. Chỉ cho phép firewall trên mạng Private, giới hạn trong subnet riêng. Không chạy quyền admin. Không mở cổng ra Internet. Cho phép PowerShell và Node trong môi trường Windows của bạn. Portable có thể đổi đường dẫn node.exe sau mỗi lần chạy.
3. Trên PC mở http://127.0.0.1:3000/pair nếu trình duyệt không tự bật. Chọn đúng IP LAN (xem ipconfig nếu có VPN). Quét QR bằng Camera, mở Safari, xoay ngang. Nếu không có QR thì kiểm tra kết nối IPv4 riêng rồi khởi động lại. Nhấp đôi biểu tượng khay để mở lại mã. Exit hoặc Ctrl+C ở console để dừng. Xem %APPDATA%\TouchRail\startup.log nếu không mở được trang. Mỗi lần chạy cần quét QR mới.
4. Menu mở 12 mục. Chạm Trackpad để quay về. Chạm CPU/RAM mở Host. Settings trên điện thoại chỉnh tốc độ, thứ tự phím và xuất/nhập JSON cho layout cùng macro. Settings ở khay Windows mở cấu hình agent. Lưu JSON hợp lệ rồi thoát và chạy lại.

**Bảo mật.** HTTP/WS không mã hóa. Ai có mã ghép nối trên mạng có thể thao tác chuột, phím và các tính năng đã bật với quyền người dùng PC. Giữ kín URL, QR và lịch sử trình duyệt. Clipboard, code, log có thể chứa bí mật. Tránh dùng trên mạng chia sẻ. Plugin .mjs có toàn quyền của Node, chỉ dùng mã tự kiểm tra. Macro chỉ ghi các nút TouchRail, lưu tại trình duyệt, không ghi bàn phím toàn hệ thống. Gỡ Setup không xóa cấu hình cá nhân.

## Điều khiển
- Một ngón di chuột, chạm trái, hai ngón chạm phải hoặc cuộn, pinch zoom theo phím Ctrl +/-. Chạm rồi chạm lần hai giữ 165 ms để kéo, nhấc để thả. Giữ 0,5 giây rồi vuốt theo hướng menu để copy/paste/undo/redo.
- Ba ngón chuyển app hoặc Task View/Desktop, bốn ngón ngang chuyển desktop. Safari có thể giữ gesture hệ thống. Cạnh trái chỉnh sáng nếu WMI hỗ trợ, cạnh phải âm lượng. Phím tắt theo mặc định ứng dụng, không tác động tin cậy tới cửa sổ elevated.
- Mixer điều khiển master, mic và phiên âm thanh theo PID. Preset đối chiếu tên tiến trình, bỏ qua mic. audioDevice mở bảng chọn Windows bằng Win+Ctrl+V. Sync timeline lấy ảnh chụp trạng thái media hiện hành và hỗ trợ tua khi app cho phép. Không tự chạy theo thời gian.
- Host lưu/khôi phục vị trí từng cửa sổ trong phiên. CPU, RAM, process, thống kê mạng tích lũy và ổ đĩa. Cảm biến bổ sung cần LibreHardwareMonitor đang cung cấp WMI. Focus đếm thời gian active theo app hoặc workspace, bỏ qua idle trên 60 giây. Pomodoro theo đồng hồ, không có cảnh báo nền.
- Clipboard chỉ đọc/ghi khi bấm và bật trên PC. Pin lưu RAM tab. Dùng Scan QR để đọc từ ảnh. AI gửi văn bản bạn nhập tới Ollama local trên PC, không tự lấy mã nguồn. Stop hủy yêu cầu đang chạy gần nhất.
- Thêm máy qua URL trong Settings để chuyển trang sang máy đã ghép nối. Không lưu danh sách qua lần điều hướng. Air Mouse và lật úp tắt mic cần secure context và cấp quyền motion, không dùng được trên HTTP LAN mặc định.

## Tích hợp tùy chọn
- Setup chọn VS Code extension rồi Reload Window. Chỉ hỗ trợ VS Code Windows cục bộ, workspace tin cậy. Extension đọc %APPDATA%\TouchRail\bridge.key, gửi workspace, branch, số lỗi file hiện tại, cờ selection/debug/conflict. Không truyền nội dung selection. Copilot cần extension tương ứng. Nếu dùng portable, có thể chép extension đã bundle từ source vào %USERPROFILE%\.vscode\extensions\localdev.touchrail-0.2.0 (package.json và extension.cjs).
- Mẫu cấu hình trong examples/settings.json. Đổi đường dẫn, tên chương trình theo PC. open là danh sách các mảng executable và argument, actions là tác vụ do PC duyệt trước. Không thông dịch shell. Dev hiển thị log cuối, exit code, Git CLI, gh run list (cần gh đã đăng nhập), danh sách port và HEAD health check. Git switch thay đổi branch thật. Kiểm tra working tree trước.
- Docker cần Docker CLI, engine đang chạy, docker=true. Dùng ID 12 ký tự từ Containers. Tác vụ do PC cấu hình có thể gọi Docker độc lập với nút bật này. AI cần Ollama đã tải model khớp settings.json. Clipboard cần clipboard=true.
- Chép uptime.mjs vào %APPDATA%\TouchRail và đăng ký tên trong plugins. Widgets gọi getState hoặc onTap và hiển thị JSON. Tự nạp lại khi sửa file. Chưa có sandbox plugin.

## Phạm vi bản beta
Đã thử trên Linux bằng backend mô phỏng, Chromium 736×414, kiểm tra CRC và payload. Chưa chạy thử trên Windows/iOS thật. Cần kiểm tra riêng khay, Core Audio, WMI, Media Session, Koffi, VS Code, Safari và độ trễ. Chưa có HTTPS tích hợp, webcam, haptic, 3D Touch, USB, nhận dạng chữ vẽ, quản lý nhiều coding agent và approval, tự động điều khiển CI/CD, FPS overlay, editor widget kéo thả, marketplace hay tự cập nhật.

## Build
Node 24. npm ci, npm run build, npm test khi cổng 3000 trống, npm start. Linux dùng loopback mô phỏng. Xem .github/workflows/windows.yml để tạo lại gói NSIS trên Ubuntu. Chạy npm ci --ignore-scripts rồi bash ci/build.sh trên Ubuntu có NSIS. Xem SIGNING.md để thiết lập ký số.
