# 연말 문방구

종이 다섯 장으로 2026년을 보내고 2027년을 맞는 사이트. 서버, DB, 빌드 과정이 없습니다.
`index.html`을 더블클릭하면 바로 열립니다.

| 주소 | 내용 |
| --- | --- |
| `/` | 메인 |
| `/receipt/` | 마음 영수증. 20문항 성향테스트, 둘이 합산 |
| `/exam/` | 나 능력고사. 나에 대한 10문제를 내고 채점 |
| `/worldcup/` | 올해의 월드컵. 준비된 5종, 직접 만들기 |
| `/fortune/` | 2027 운세 달력 |
| `/bingo/` | 2027 빙고 |

## GitHub Pages로 배포

1. Public 저장소의 `Add file > Upload files`에 이 폴더 **안의 파일과 폴더를 전부** 끌어다 놓고 커밋합니다. `index.html`이 저장소 맨 위에 있어야 합니다.
2. `Settings > Pages`에서 Source는 `Deploy from a branch`, Branch는 `main`과 `/ (root)`로 저장합니다.
3. 카톡 미리보기 그림을 쓰려면 모든 `index.html`에서 `https://내아이디.github.io/저장소이름/`을 실제 주소로 바꿉니다(편집기의 전체 바꾸기로 6곳).

## 방문 수, 공유 수

`config.js`의 `---`를 GoatCounter 코드로 바꾸면 전부 켜집니다. 페이지에 스크립트를 따로 넣지 마세요.

| GoatCounter에 보이는 이름 | 뜻 |
| --- | --- |
| `/`, `/receipt`, `/exam` ... | 페이지별 방문 |
| `receipt-done`, `exam-done` ... | 끝까지 함 |
| `receipt-share` ... | 공유하거나 링크 복사 |
| `receipt-from-link` ... | 공유 링크로 들어옴 |
| `receipt-image`, `bingo-image` | 이미지 만들기 |
| `exam-made`, `worldcup-made` | 문제나 후보를 직접 만듦 |
| `receipt-pair`, `bingo-bingo` | 둘이 합산, 빙고 완성 |

메인에 방문 수를 띄우려면 GoatCounter 설정에서 `Allow adding visitor counts on your website`를 켭니다.
파일을 더블클릭해서 열었을 때는 집계되지 않습니다.

## 내용 고치기

문구는 각 폴더의 `data.js`에만 있습니다. 배포한 뒤 영수증과 능력고사의 문항 순서를 바꾸면 이미 공유된 링크의 결과가 달라집니다.

## 공유되는 원리

내용을 주소의 `#` 뒤에 담습니다. `#` 뒤는 서버로 전송되지 않지만 링크를 받은 사람은 볼 수 있습니다.
능력고사 정답도 링크 안에 있어서, 작정하고 뜯어보면 알 수 있습니다.
