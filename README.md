# 책 바코드 스캐너

스마트폰 카메라로 책 뒤표지의 ISBN 바코드를 스캔하면 도서 정보를 보여주는 웹페이지입니다.

- 바코드 인식: html5-qrcode (브라우저 안에서 처리)
- 도서 정보: 카카오 책 검색 API (기본), Google Books · Open Library (보조)
- 카카오 REST API 키는 각자의 브라우저(localStorage)에만 저장됩니다.

카메라는 https 주소에서만 동작하므로 GitHub Pages로 배포해서 사용하세요.
