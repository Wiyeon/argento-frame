export const config = { runtime: 'edge' };

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { scenario } = await req.json();

    if (!scenario || scenario.trim().length < 5) {
      return new Response(JSON.stringify({ error: '시나리오를 입력해주세요.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const prompt = `당신은 영화 프리프로덕션 전문가입니다. 아래 시나리오를 분석해서 스토리보드 컷 리스트를 JSON으로 반환해주세요.

시나리오:
${scenario}

다음 규칙을 따라주세요:
1. 문장/장면 단위로 컷을 분할하세요 (최대 8컷)
2. 각 컷마다 아래 필드를 채워주세요:
   - cut: 컷 번호 (1부터 시작)
   - shot: 샷 타입 코드 (CU / MS / WS / OTS / EST 중 하나)
     * CU = Close-Up (얼굴, 눈빛, 감정 표현)
     * MS = Medium Shot (인물 상반신, 기본 대화)
     * WS = Wide Shot (인물 전신 + 배경, 이동)
     * OTS = Over-the-Shoulder (두 인물 대화)
     * EST = Establishing Shot (장소 전경, 배경 묘사)
   - label: 샷 타입 풀네임 (영문)
   - lens: 추천 렌즈 (예: 85mm, 50mm, 35mm, 24mm)
   - move: 카메라 무브 (Static / Dolly In / Dolly Out / Tracking / Pan / Crane Up / Crane Down 중 하나)
   - desc: 이 컷에서 보여줄 내용 한 줄 요약 (한국어, 20자 이내)

반드시 JSON 배열만 반환하세요. 설명 텍스트 없이 순수 JSON만:
[{"cut":1,"shot":"CU","label":"Close-Up","lens":"85mm","move":"Static","desc":"민준의 굳은 표정"}]`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.content[0].text.trim();

    // JSON 파싱
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('JSON 파싱 실패');
    const cuts = JSON.parse(jsonMatch[0]);

    return new Response(JSON.stringify({ cuts }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
