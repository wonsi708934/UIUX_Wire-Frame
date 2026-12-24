const fs = require("node:fs");
const path = require("node:path");

const names = [
  "splash", "onboarding", "home", "theme-sheet", "guide", "tutorial", "mode-basic",
  "mode-handsfree", "habitat-day", "habitat-evening", "habitat-night", "habitat-dawn",
  "animal-detail", "dex",
];
const head = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#edf1ed">
  <title>틈새로</title>
  <link rel="stylesheet" href="./style.css">
  <script src="./script.js" defer></script>
</head>
<body>
  <div id="viewport">
    <div id="canvas" class="canvas">
      <main id="screen" class="size-full" aria-label="틈새로"></main>
      <div id="overlay"></div>
      <p id="status-message" class="sr-only" role="status"></p>
    </div>
  </div>
  <noscript>틈새로를 이용하려면 JavaScript를 활성화해 주세요.</noscript>

  <!-- Figma 화면과 오버레이. 각 레이어의 원본 노드 ID는 script.js의 동작과 연결됩니다. -->
`;
const screens = names.map(name => {
  return fs.readFileSync(path.join(__dirname, name + ".html"), "utf8")
    .trim()
    .replace(/\{\x60([^\x60]*)\x60\}/g, "$1")
    .split(/\r?\n/)
    .map(line => "  " + line)
    .join("\n");
});
fs.writeFileSync(path.join(__dirname, "../app/index.html"), head + screens.join("\n\n") + "\n</body>\n</html>\n");
