# 2026 마음 영수증

질문 9개로 올해 내가 어디에 마음을 썼는지 영수증으로 뽑아주는 성향테스트.
서버, DB, 빌드 과정이 없습니다. `index.html`을 더블클릭하면 바로 열립니다.

## GitHub Pages로 배포

1. GitHub에서 Public 저장소를 새로 만듭니다.
2. `Add file > Upload files`에 이 폴더 **안의 파일들**을 끌어다 놓고 커밋합니다. `index.html`이 저장소 맨 위에 있어야 합니다.
3. `Settings > Pages`에서 Source는 `Deploy from a branch`, Branch는 `main`과 `/ (root)`로 저장합니다.
4. 잠시 뒤 `https://내아이디.github.io/저장소이름/`으로 열립니다.
5. 카톡 미리보기 그림을 쓰려면 `index.html`의 `og:image` 주소를 4번 주소로 바꿉니다.

## 방문 수, 공유 수 보기

1. https://www.goatcounter.com 에서 가입하며 코드를 정합니다.
2. `data.js` 맨 위 `GOATCOUNTER_CODE`에 그 코드를 넣고 다시 올립니다.
3. `https://코드.goatcounter.com`에서 봅니다.

| 이름 | 뜻 |
| --- | --- |
| `/` | 방문 |
| `test-done` | 테스트 완료 |
| `share` | 링크 공유 또는 복사 |
| `from-link` | 공유 링크로 들어옴 |
| `image` | 이미지 만들기 |

시작 화면에 방문 수를 띄우려면 GoatCounter 설정에서 `Allow adding visitor counts on your website`를 켭니다.
내 컴퓨터에서 파일로 열었을 때는 집계되지 않습니다.

## 파일

| 파일 | 내용 |
| --- | --- |
| `data.js` | 문항, 유형 8개, 운세, 벌칙 문구. 내용만 바꿀 때는 이 파일만 고치면 됩니다 |
| `app.js` | 채점, 화면, 공유 링크, 이미지 저장 |
| `style.css` | 디자인 |
| `og.png` | 링크 미리보기 그림 |

## DB 없이 공유되는 원리

답변과 이름을 주소의 `#` 뒤에 담습니다(`#a=답변&n=이름`). 두 사람 결과는 `b`, `m`이 더 붙습니다.
`#` 뒤는 서버로 전송되지 않지만, 링크를 받은 사람은 이름과 답변을 볼 수 있습니다.
배포한 뒤 `data.js`에서 문항이나 선택지 순서를 바꾸면 이미 뿌린 링크의 결과가 달라집니다.
