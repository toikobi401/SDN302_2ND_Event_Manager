@AGENTS.md

## Riêng cho Claude

- Trả lời người dùng bằng tiếng Việt.
- Nghiệp vụ lấy từ `docs/quy-tac-nghiep-vu.md`. Khi người dùng chốt một quy tắc mới hoặc đổi quy tắc cũ, cập nhật file đó trong cùng lượt: quy tắc mới lấy mã `BR-xx` tiếp theo, quy tắc bỏ thì ghi *(đã bỏ)*, không đánh lại số; kèm nhãn **[chốt]** / **[đề xuất]**. Quy tắc mới đụng tới thời gian thì rà lại nhóm D cho khỏi xung đột.
- Thiết kế UI nằm trên canvas Claude (link trong AGENTS.md). Trước khi sửa canvas, đọc lại file trên canvas vì người dùng có thể đã sửa tay.
- Không push hoặc merge thẳng vào `main`, kể cả khi được bảo "push". Làm trên nhánh cá nhân, đưa vào `development` bằng pull request. Hỏi trước mỗi lần push hoặc tạo PR.
