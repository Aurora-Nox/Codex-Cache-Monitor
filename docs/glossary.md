# 术语表 / Glossary

本表是 `locales/*.json` 的术语基准。同一个概念在一种语言里只使用一种译法；修改译文时先改这里，再改语言包，最后把 `docs/glossary.json` 的 `must` 规则同步（`python -I -B monitor.py --audit-locales` 会检查）。

The table is the terminology baseline for `locales/*.json`: one concept, one rendering per language. Change this file and `docs/glossary.json` together when a term is revised; the audit command checks the `must` rules.

| 语言 | 命中率 | 已缓存输入 | 未缓存输入 | 上下文压缩 | 子智能体 | 主智能体 | 压缩阈值 |
|---|---|---|---|---|---|---|---|
| en | hit rate | cached input tokens | uncached input tokens | context compaction | subagents | main agent | compaction threshold |
| zh-CN | 命中率 | 已缓存输入 | 未缓存输入 | 上下文压缩 | 子智能体 | 主智能体 | 压缩阈值 |
| zh-TW | 命中率 | 已快取輸入 | 未快取輸入 | 上下文壓縮 | 子代理 | 主代理 | 壓縮門檻 |
| ja | ヒット率 | キャッシュ済み入力 | 未キャッシュ入力 | コンテキスト圧縮 | サブエージェント | メインエージェント | 圧縮しきい値 |
| ko | 적중률 | 캐시된 입력 | 미캐시 입력 | 컨텍스트 압축 | 하위 에이전트 | 기본 에이전트 | 압축 기준 |
| de | Trefferquote | Eingabe aus dem Cache | Eingabe ohne Cache | Kontextverdichtung | Unteragenten | Hauptagent | Schwelle für Kontextverdichtung |
| fr | taux de succès | tokens en cache | tokens hors cache | compression du contexte | sous-agents | agent principal | seuil global |
| es | tasa de aciertos | tokens en caché | tokens sin caché | compactación del contexto | subagentes | agente principal | umbral global |
| pt | taxa de acertos | tokens em cache | tokens fora do cache | compactação do contexto | subagentes | agente principal | limite global |
| it | tasso di hit | token in cache | token fuori cache | compattazione del contesto | sottoagenti | agente principale | soglia globale |
| ru | доля попаданий | вход из кэша | вход вне кэша | сжатие контекста | субагенты | основной агент | общий порог сжатия |
| id | rasio hit | input dari cache | input di luar cache | pemadatan konteks | subagen | agen utama | ambang global |
| vi | tỷ lệ trúng | đầu vào từ bộ đệm | đầu vào ngoài bộ đệm | nén ngữ cảnh | tác nhân phụ | tác nhân chính | ngưỡng chung |
| th | อัตราพบ | อินพุตจากแคช | อินพุตนอกแคช | การบีบอัดบริบท | เอเจนต์ย่อย | เอเจนต์หลัก | เกณฑ์ส่วนกลาง |
| tr | isabet oranı | önbellekten gelen girdi | önbellek dışı girdi | bağlam sıkıştırma | alt ajanlar | ana ajan | genel eşik |
| ar | نسبة الإصابة | من الذاكرة المؤقتة | خارج الذاكرة المؤقتة | ضغط السياق | الوكلاء الفرعيون | الوكيل الرئيسي | حد الضغط |
| pcm | hit rate | cached input | uncached input | context compaction | subagents | main agent | compaction threshold |
| ha | adadin samu | alamun shigarwa da a cache | alamun shigarwa da ba a cache ba | matsewar mahalli | ƙananan wakilai | babban wakili | iyakar matsewa |
| arz | نسبة الإصابة | اللي في الكاش | اللي برة الكاش | ضغط السياق | الوكلاء الفرعيين | الوكيل الرئيسي | حد الضغط العام |
| mr | हिट दर | कॅश्ड इनपुट | अनकॅश्ड इनपुट | संदर्भ कॉम्पॅक्शन | उप-एजंट | मुख्य एजंट | जागतिक कॉम्पॅक्शन मर्यादा |
| te | హిట్ రేటు | క్యాష్డ్ ఇన్‌పుట్ | అన్‌క్యాష్డ్ ఇన్‌పుట్ | కాంటెక్స్ట్ కంప్యాక్షన్ | సబ్‌ఏజెంట్లు | ప్రధాన ఏజెంట్ | గ్లోబల్ కంప్యాక్షన్ పరిమితి |
| pa | ਹਿੱਟ ਰੇਟ | ਕੈਸ਼ਡ ਇਨਪੁਟ | ਅਨਕੈਸ਼ਡ ਇਨਪੁਟ | ਸੰਦਰਭ ਕੰਪੈਕਸ਼ਨ | ਸਬ-ਏਜੰਟ | ਮੁੱਖ ਏਜੰਟ | ਗਲੋਬਲ ਕੰਪੈਕਸ਼ਨ ਹੱਦ |
| yue | 命中率 | 已快取輸入 | 未快取輸入 | 上下文壓縮 | 子智能體 | 主智能體 | 全域壓縮閾值 |
| jv | tingkat hit | token input sing di-cache | token input sing ora di-cache | kompaksi konteks | subagen | agen utama | ambang kompaksi global |
| gu | હિટ રેટ | કૅશ્ડ ઇનપુટ | અનકૅશ્ડ ઇનપુટ | સંદર્ભ કૉમ્પૅક્શન | સબએજન્ટ | મુખ્ય એજન્ટ | વૈશ્વિક કૉમ્પૅક્શન મર્યાદા |
| am | የምት መጠን | የተሸጎጠ ግብዓት | ያልተሸጎጠ ግብዓት | የአውድ መጨመቅ | ንዑስ ወኪሎች | ዋና ወኪል | የአለምአቀፍ መጨመቅ ገደብ |

## 约定 / Conventions

- **不翻译的内容**：`Codex`、`CSV`、`UTC`、`Token`（大小写按各语言习惯，如 `tokens` / `Токены` / `โทเค็น`）、`127.0.0.1`、`X-Local-Monitor`、`#` 序号、`{0}` 占位符。
- **单位与缩写**：`pp`（百分点）可本地化为 "punti percentuali" / "Prozentpunkte" 等短词，但必须保持简短，放在 `sigFall` 中不挤爆按钮。
- **新增语言**：`pcm`、`ha`、`jv` 使用拉丁字母；`arz` 为 RTL（已加入前端 RTL 列表与审计规则）；`mr`、`te`、`pa`、`gu` 使用各自印度文字；`yue` 使用繁体粤语书面语；`am` 使用埃塞俄比亚文字。语言顺序见 [languages.md](languages.md)。
- **模型 / 智能体**：AI 语境下 "model" 用「模型 / model / モデル / 모델 / Modell / modèle / modelo / modello / модель / model / mô hình / โมเดล / model / نموذج」；阿拉伯语不可用「الطراز」（那是车型/款式）。
- **RTL 语言**：嵌入拉丁或数字片段（如 `< 5%`、`(UTC+8)`）用成对的 `U+2066 … U+2069` 包住；`--audit-locales` 会检查是否配对。
- **引号**：中日韩与 RTL 文案中避免 ASCII 双引号 `"`，改用本地引号（「」、“”、« » 等）。
- **机器可读规则**：`docs/glossary.json` 的 `must` 指定某语言某些键必须包含的核心词；`labelKeys` 是需要检查按钮溢出的紧凑标签；`nonLatin` / `rtl` / `properKeys` 驱动其余规则。
