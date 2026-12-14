# 우리 결혼 플랜

두 사람이 함께 채우는 결혼 준비 페이지입니다. 빌드 과정 없는 정적 사이트라 GitHub Pages 에 그대로 올라갑니다.

- 홈: D-day, 진행률, 지금 해야 할 일
- 캘린더: 날짜별 D-000, "언제 무엇을 예약할지" 권장 일정, 놓친 일 알림, 캘박(.ics·구글 캘린더), 일정 추가
- 체크리스트: 시기별 할 일, 담당, 메모
- 함께 정하기: 각자의 생각과 둘의 결론
- 비용·정산: 항목별 예산, 계약금·잔금 결제일, 둘 사이 정산
- 업체 비교, 하객, 준비 가이드

## 데이터는 어디에 저장되나

이 저장소(공개)에는 코드만 있습니다. 이름, 예산, 하객 같은 내용은 여기에 올리지 않습니다.

- 기본: 각자의 브라우저에 저장
- 함께 쓰기: 비공개 저장소의 `plan.json` 으로 동기화

### 함께 쓰기 설정

1. 비공개 저장소를 하나 만듭니다 (예: `wedding-plan-data`).
2. [Fine-grained token](https://github.com/settings/personal-access-tokens/new) 을 만듭니다.
   - Repository access: 위 저장소 하나만
   - Permissions → Contents: Read and write
   - 만료일은 예식 이후로
3. 두 사람의 기기에서 사이트의 **설정** 화면에 저장소 이름(`계정/wedding-plan-data`)과 토큰을 넣습니다.

토큰을 받은 사람은 그 저장소를 읽고 쓸 수 있습니다. 둘만 공유하고, 잃어버리면 GitHub 에서 폐기하세요.

## 개발

```
python -m http.server 8000   # http://localhost:8000
node --test
```
