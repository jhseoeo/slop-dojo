# 배포

구성: **Vercel**(사이트) + **Neon**(Postgres) + **GitHub Pages**(브라우저 Go 실행기 파일, 나중에 Cloudflare R2로) + GitHub OAuth(로그인) + Anthropic API(AI 채점, 권장).
모두 무료 구간 안에서 돈다. Vercel Hobby는 비상업용만 허용한다.

실행기 파일(약 73MB)을 사이트 밖에 두는 이유: Vercel 빌드에서는 Go 툴체인을 만들 수 없고, 학습자마다 처음에 20~73MB를 받아 가므로
Vercel 전송량(월 100GB)을 쓰지 않는 편이 낫다. 오래 갈 자리는 전송 요금이 없는 R2다. 사이트는 `NEXT_PUBLIC_GO_ARTIFACTS_URL`이 가리키는 곳에서 실행기를 받는다.

## 1. 실행기 파일 올리기

**지금은 GitHub Pages**: 저장소 `jhseoeo/slop-dojo-runner`(공개)의 `go1.27.4/`에 파일을 올려 두었고,
`https://jhseoeo.github.io/slop-dojo-runner/go1.27.4/`에서 내려준다. CORS(`*`)가 기본으로 열려 있고, `.wasm`은 gzip으로
보내지만 브라우저가 풀어 주므로 sha256이 맞으며, `std.tar.gz`에는 `Content-Encoding`이 붙지 않는다 (`artifacts:check` 통과).
툴체인을 바꾸면 그 저장소에 새 버전 폴더를 올리고 Pages 빌드 뒤 `artifacts:check`로 확인한다.
GitHub Pages는 월 전송량 100GB(권장치)라 학습자가 늘면 아래 R2로 옮긴다. R2는 켜려면 결제수단 등록이 필요하다.

### R2로 옮길 때

로컬에서 한 번 한다. Go 툴체인 버전이 바뀔 때만 다시 한다.

```sh
pnpm toolchain:build                       # toolchain/go/dist/go1.27.4/ 만들기 (Go 필요)
pnpm dlx wrangler@4 login --device         # Cloudflare 로그인 (코드 입력 방식, 브라우저가 다른 기기여도 된다)
pnpm dlx wrangler@4 r2 bucket create slop-dojo-runner
pnpm artifacts:publish slop-dojo-runner    # 업로드 + CORS 설정 (toolchain/go/r2-cors.json)
pnpm dlx wrangler@4 r2 bucket dev-url enable slop-dojo-runner   # 공개 주소 켜기, 주소를 출력한다
pnpm artifacts:check https://<공개 주소>/go1.27.4/              # 브라우저가 받는 방식 그대로 검사
```

- `artifacts:check`는 파일마다 sha256, CORS 헤더, `Content-Encoding`을 확인한다. `std.tar.gz`에 `Content-Encoding: gzip`이 붙으면
  브라우저가 풀어 버려 실행기가 `E_HASH_MISMATCH`로 멈춘다. 업로드 스크립트는 이 헤더를 붙이지 않는다.
- r2.dev 주소는 속도 제한이 있는 개발용 주소다. Cloudflare에 연결된 도메인이 있으면 대시보드에서 버킷에 사용자 도메인을 붙이는 편이 낫다.
- CORS는 모든 출처(`*`)를 허용한다. 공개 정적 파일이고 쿠키를 쓰지 않으므로 괜찮다.

## 2. Vercel 프로젝트

1. vercel.com에서 GitHub로 로그인 → **Add New → Project** → `slop-dojo` 저장소 가져오기.
2. **Root Directory**를 `apps/web`으로 바꾼다. 프레임워크는 Next.js로 잡힌다. 빌드 명령은 기본값(`pnpm build`) 그대로 둔다.
   - `prebuild`가 콘텐츠 번들을 만들고(`../../content/<언어>`를 언어마다 읽는다) DB 마이그레이션을 적용한다.
     TypeScript 실행기 파일(4.3MB, 압축해 1MB쯤)도 이때 `public/artifacts/ts6.0.3/`에 만들어 사이트에서 바로 준다. 따로 올릴 것이 없다.
     Python 실행기 파일(13.7MB, 압축해 7MB쯤)도 같은 방식으로 `public/artifacts/py314.0.8/`에 만든다.
   - "Include files outside the root directory"는 켜져 있어야 한다 (기본값). 콘텐츠와 `packages/`의 실행기를 읽는다.
3. 첫 배포는 환경변수가 없어 로그인에서 실패해도 된다. 도메인(`https://<프로젝트>.vercel.app`)을 확인하는 용도다.

## 3. Neon (Postgres)

Vercel 프로젝트의 **Storage → Create Database → Neon**. 프로젝트에 연결하면 `DATABASE_URL`이 들어간다.
마이그레이션은 빌드 때 `prebuild`가 적용하므로 따로 할 일이 없다.

## 4. GitHub OAuth 앱

GitHub → Settings → Developer settings → **OAuth Apps → New OAuth App**.

- Homepage URL: `https://<프로젝트>.vercel.app`
- Authorization callback URL: `https://<프로젝트>.vercel.app/api/auth/callback/github`

만든 뒤 Client ID와 새로 만든 Client secret을 아래 환경변수에 넣는다. 로컬 개발용 OAuth 앱과는 따로 만든다 (콜백이 다르다).

## 5. 환경변수 (Vercel → Settings → Environment Variables, Production)

| 이름 | 값 | 비고 |
| --- | --- | --- |
| `DATABASE_URL` | Neon 연결이 넣어 줌 | |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`로 만든 값 | 필수 |
| `BETTER_AUTH_URL` | `https://<프로젝트>.vercel.app` | 필수. 끝에 `/` 없이 |
| `GITHUB_CLIENT_ID` | OAuth 앱 Client ID | 필수 |
| `GITHUB_CLIENT_SECRET` | OAuth 앱 Client secret | 필수 |
| `NEXT_PUBLIC_GO_ARTIFACTS_URL` | `https://jhseoeo.github.io/slop-dojo-runner/go1.27.4/` (R2로 옮기면 그 주소) | 빌드 때 박힌다. 바꾸면 다시 배포 |
| `PROLANG_INCLUDE_CANDIDATES` | `1` | 지금 콘텐츠가 모두 `candidate`라 없으면 문제가 하나도 안 보인다. 승인을 마치면 지운다 |
| `ANTHROPIC_API_KEY` | API 키 | 권장. 없으면 리뷰는 줄 위치로만 채점하고(맞혀도 `partial`), 조건 쓰기는 채점하지 않아 도감이 열리지 않는다 |
| `PROLANG_DAILY_GRADES` | 예: `30` | 사용자당 하루 AI 채점 횟수 (기본 100) |

넣은 뒤 **Deployments → Redeploy**. `BETTER_AUTH_*`·`GITHUB_*`가 하나라도 없으면 로그인을 처리하는 첫 요청에서 바로 오류가 난다 (조용히 기본값으로 뜨지 않는다).

Preview 배포(브랜치·PR)도 쓰려면 같은 값을 Preview 환경에도 넣어야 한다. 다만 GitHub 로그인 콜백은 운영 도메인 하나만 등록돼 있어 Preview에서는 로그인이 안 된다.
지금은 Production만 쓴다.

## 6. AI 채점 비용 상한

Anthropic Console에서 월 사용 한도를 건다 (예: $10). 한도에 걸리면 채점 호출이 실패하고, 사이트는 줄 위치 채점으로 계속 돈다.
채점 1회는 Haiku 기준 약 $0.001이다.

## 7. 배포 뒤 확인

1. 사이트에서 GitHub로 로그인한다.
2. 트랙에서 레슨 하나를 끝까지 푼다. 보이는 테스트 실행이 돌면 실행기가 제대로 내려온 것이다.
3. 쓰기 문제가 있는 회차에서 코드를 실행해 본다.
4. 브라우저 개발자 도구 Network 탭에서 `compile.wasm` 등이 실행기 주소에서 200으로 오는지 본다 (두 번째부터는 Cache Storage에서 읽는다).
