import path from "node:path";
import { Font } from "@react-pdf/renderer";

let registered = false;

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
// 한글 글자 앞에서만 끊어 숫자·문장부호는 앞 글자에 붙어 있게 한다
const HANGUL_SEGMENT = /[^가-힯]*[가-힯][^가-힯]*|[^가-힯]+/gu;

type HyphenationCallback = Parameters<typeof Font.registerHyphenationCallback>[0];

/** 한글 폰트 등록 (PRD 9장: 본문·표·굵은 글씨 모두 적용) */
export function registerFonts() {
  if (registered) return;
  const dir = path.join(process.cwd(), "public", "fonts");
  Font.register({
    family: "Pretendard",
    fonts: [
      { src: path.join(dir, "Pretendard-Regular.ttf"), fontWeight: "normal" },
      { src: path.join(dir, "Pretendard-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  // 한글: 어절(띄어쓰기) 단위로 줄바꿈하고, 한 줄을 넘길 만큼 긴 어절(9자 이상)만
  // 글자 사이에서 끊는다. 끊을 때 하이픈(-)은 붙이지 않는다 (hyphen: null).
  const callback = (word: string) => {
    if (!HANGUL.test(word) || Array.from(word).length < 9) return [word];
    return (word.match(HANGUL_SEGMENT) ?? [word]).map((string) => ({ string, hyphen: null }));
  };
  Font.registerHyphenationCallback(callback as unknown as HyphenationCallback);
  registered = true;
}
