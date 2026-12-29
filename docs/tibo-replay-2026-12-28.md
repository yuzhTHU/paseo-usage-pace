# Tibo 额度重置预告回放

2026-12-28 · Usage Pace · [本次解析器](../server/estimate.ts)

**14 条给出具体钟点，7 条提取出时间。** 加上 8 条相对时长和 10 条午夜或日终预告，共 32 条有时间线索，返回 7 条（21.9%）。另外 23 条只有日期、模糊承诺或试探性提议，均未生成精确时间。

| 时间表达 | 帖数 | 提取到时间 | 返回空值 |
|---|---:|---:|---:|
| 明确钟点 | 14 | 7 | 7 |
| 相对时长或发放窗口 | 8 | 0 | 8 |
| 日终与午夜 | 10 | 0 | 10 |
| 日期、模糊预告与试探性表述（不计入分母） | 23 | 0 | 23 |

## 统计口径

- 按 X 帖子 ID 去重，逐条把公开归档中的帖文或节录送入 estimateReset。发布时间从 ID 中的毫秒时间戳还原，所有表格以北京时间显示。预告中的原时区保留。链接指向对应原帖。
- 表中“—”表示未给出时间。32 条的分母包含范围、储备额度、个别用户群的到账进度和单独的跟帖，衡量的是有时间线索时的输出覆盖率。部分案例适合显示区间或保留模糊表达，不能全部算解析错误。
- 逐条独立回放，跳过实时接口的候选筛选、轮询和去重。未测历史接口能否收录原帖，也没有把推文当成账户真实到账的证据。没有统计全量负样本的误报率。
- 归档并非完整 X 历史。日档索引到 10 月 16 日，其中 18 个日期请求限流，其他来源只补到部分内容。有些文本为节录，可能缺少上下文。仅有编辑转述的记录不参加命中统计，例如 [7 月的 6M 里程碑](https://whenreset.app/api/)（[帖子链接](https://x.com/thsottiaux/status/2076365965915467978)）。
- 校验时按 PST 字面值 UTC−08:00。8 月 30 日那条按字面为北京时间 10:00，若作者泛指太平洋当地钟表时间则为 09:00，意图无法确定。12 月的 6 条没有这个歧义。解析器会丢失“约”的语气，只保留时刻和是否截止。
- 下表用中文归纳时限。日档、事件站和监测日志的原文长度可能不同。来源代号见文末。

## 明确钟点

| 发帖（北京，2026） | 来源 | 预告含义 | 插件输出（北京） | 备注 |
|---|---|---|---|---|
| [08-22 07:40](https://x.com/thsottiaux/status/2090947196107764189) | X | 储备重置，20:00 PST 前 | — | 未覆盖储备发放句式 |
| [08-23 14:29](https://x.com/thsottiaux/status/2091412393368945027) | X | 次日约 14:00 PST | — | 原文写成 14pm，另有[更正](https://x.com/thsottiaux/status/2091413240337326588) |
| [08-30 04:43](https://x.com/thsottiaux/status/2093801838504186008) | X | 14:30 PST | — | 跟帖省略重置关键词 |
| [08-31 03:24](https://x.com/thsottiaux/status/2094144275957350900) | X | 18:00 PST | 08-31 10:00 | 按 PST 字面值，夏令时有歧义 |
| [09-08 03:24](https://x.com/thsottiaux/status/2097043464538264003) | X | 当天约 18:00 PST | — | 前文歌词含 never，被整帖否决 |
| [10-02 10:14](https://x.com/thsottiaux/status/2105843926221660585) | R | 次日 10:00 PST | — | 后文解释含 after，被整帖否决 |
| [10-22 14:55](https://x.com/thsottiaux/status/2113162413008884099) | R | 次日 10:00 PST 前 | — | 跟帖省略重置关键词 |
| [10-23 12:47](https://x.com/thsottiaux/status/2113492502355562875) | R | 次日 10:00 PST 前 | — | 跟帖省略重置关键词 |
| [12-01 14:13](https://x.com/thsottiaux/status/2127647342405054646) | R | 次日约 16:00 PST | 12-02 08:00 | 提取到钟点，未保留“约” |
| [12-12 05:00](https://x.com/thsottiaux/status/2131494304573215049) | R | 20:00 PST 前 | 12-12 12:00 前 | 钟点与截止属性相符 |
| [12-19 13:41](https://x.com/thsottiaux/status/2134162240869916889) | R | 次日 16:00 PST 前 | 12-20 08:00 前 | 钟点与截止属性相符 |
| [12-26 03:39](https://x.com/thsottiaux/status/2136547424890200433) | D | 当天 13:00 PST 前 | 12-26 05:00 前 | 钟点与截止属性相符 |
| [12-26 06:49](https://x.com/thsottiaux/status/2136595292728484104) | D | 次日 16:00 PST 前 | 12-27 08:00 前 | 钟点与截止属性相符 |
| [12-27 09:21](https://x.com/thsottiaux/status/2136995950824673692) | D | 次日 16:00 PST 前 | 12-28 08:00 前 | 钟点与截止属性相符 |

## 相对时长或发放窗口

| 发帖（北京，2026） | 来源 | 预告含义 | 插件输出（北京） | 备注 |
|---|---|---|---|---|
| [06-30 07:39](https://x.com/thsottiaux/status/2071740419030053227) | L | 一小时内，另有储备额度 | — | 混合两个事件，含 bank |
| [07-10 05:24](https://x.com/thsottiaux/status/2075330198887940337) | X | 一小时内陆续到账 | — | 未覆盖传播时长表述 |
| [07-10 13:30](https://x.com/thsottiaux/status/2075452680760443190) | L | 24 小时内两次 | — | 多次重置，不能压成单个时间点 |
| [07-11 13:54](https://x.com/thsottiaux/status/2075820987833274448) | X | 未来 30 分钟内 | — | 未覆盖 over next |
| [07-22 00:47](https://x.com/thsottiaux/status/2079609157934886975) | X | 未来一小时内 | — | 不接受 the next hour |
| [08-13 09:01](https://x.com/thsottiaux/status/2087706104814023111) | X | 约一小时内 | — | 未覆盖近似时长 |
| [08-24 10:09](https://x.com/thsottiaux/status/2091709346371838240) | X | 企业账户约五分钟后完成 | — | 跟帖，限定账户范围 |
| [10-15 12:56](https://x.com/thsottiaux/status/2110595554036400151) | X | 未来两小时内 | — | 跟帖，未覆盖 within the next |

## 日终与午夜

| 发帖（北京，2026） | 来源 | 预告含义 | 插件输出（北京） | 备注 |
|---|---|---|---|---|
| [09-05 04:57](https://x.com/thsottiaux/status/2095979536043401428) | X | 储备重置，日终前 | — | 20:00 是开户门槛 |
| [09-05 08:39](https://x.com/thsottiaux/status/2096035437299237298) | X | 储备重置，日终 | — | 20:00 是开户或升级门槛 |
| [09-12 11:20](https://x.com/thsottiaux/status/2098612714704891959) | X | 当天午夜前 | — | 未写时区 |
| [10-08 03:19](https://x.com/thsottiaux/status/2107913738791596286) | R | 储备重置，PST 日终前 | — | 跟帖 |
| [10-11 06:16](https://x.com/thsottiaux/status/2109045392684032299) | R | 日终前 | — | 未写时区 |
| [10-13 09:03](https://x.com/thsottiaux/status/2109812360596865224) | X | PST 日终前 | — | 不支持 EOD |
| [10-18 00:21](https://x.com/thsottiaux/status/2111492738025959922) | G | 当天 PST 日终前 | — | 跟帖 |
| [10-25 11:40](https://x.com/thsottiaux/status/2114200291319124163) | R | PST 午夜前 | — | 跟帖 |
| [10-28 10:43](https://x.com/thsottiaux/status/2115273253711409208) | R | PST 午夜前 | — | 跟帖 |
| [12-02 12:44](https://x.com/thsottiaux/status/2127987172976529572) | R | 次日日终前 | — | 未写时区，明确未承诺钟点 |

## 日期、模糊预告与试探性表述（不计入分母）

| 发帖（北京，2026） | 来源 | 预告含义 | 插件输出（北京） | 备注 |
|---|---|---|---|---|
| [03-03 09:50](https://x.com/thsottiaux/status/2028649088594436225) | L | 将重置，无钟点 | — |  |
| [03-10 11:51](https://x.com/thsottiaux/status/2031216405266481489) | N | 稍后重置 | — |  |
| [03-11 13:38](https://x.com/thsottiaux/status/2031605592352313567) | N | 稍后可见 | — |  |
| [04-21 07:15](https://x.com/thsottiaux/status/2046367145588916687) | L | 即将重置 | — |  |
| [04-21 22:52](https://x.com/thsottiaux/status/2046602907077038501) | L | 几小时后 | — |  |
| [06-27 07:39](https://x.com/thsottiaux/status/2070653282440405046) | N | 几小时内 | — |  |
| [07-11 01:59](https://x.com/thsottiaux/status/2075641131002700120) | X | 当天晚些时候再来一次 | — |  |
| [07-16 12:14](https://x.com/thsottiaux/status/2077607697487188198) | X | 几分钟后，归档有截断 | — |  |
| [08-09 04:34](https://x.com/thsottiaux/status/2086189414292865249) | X | 周一，带玩笑语气 | — |  |
| [08-21 19:43](https://x.com/thsottiaux/status/2090766694897619318) | X | 当天发放储备额度 | — |  |
| [08-23 14:11](https://x.com/thsottiaux/status/2091407991736332689) | X | 明天重置 | — |  |
| [08-27 14:31](https://x.com/thsottiaux/status/2092862554632826968) | X | 试探性提及明天 | — |  |
| [08-29 12:07](https://x.com/thsottiaux/status/2093551005711679557) | X | 很快，但不是今天 | — |  |
| [08-30 05:23](https://x.com/thsottiaux/status/2093811840258293947) | X | 庆祝推迟到明天 | — |  |
| [09-04 07:12](https://x.com/thsottiaux/status/2095651088502591861) | X | 按天补发储备额度 | — |  |
| [09-22 12:31](https://x.com/thsottiaux/status/2102254445082116335) | X | 周二 | — |  |
| [09-26 08:07](https://x.com/thsottiaux/status/2103637477760311522) | X | 将为付费用户重置 | — |  |
| [09-27 05:41](https://x.com/thsottiaux/status/2103963215885701493) | X | 下周 | — |  |
| [10-31 13:42](https://x.com/thsottiaux/status/2116405414921384099) | W | 未来两天发放储备额度 | — |  |
| [11-11 14:57](https://x.com/thsottiaux/status/2120410480204525936) | R | 周四，试探性表述 | — |  |
| [11-13 05:59](https://x.com/thsottiaux/status/2120999993079451919) | R | 储备额度即将到账 | — |  |
| [11-26 10:50](https://x.com/thsottiaux/status/2125784147889393806) | R | 将补发储备额度 | — |  |
| [12-26 14:40](https://x.com/thsottiaux/status/2136713824992731588) | N | 连续几天重置的提议 | — |  |

## 归档来源

- X · [Codex Reset 日档](https://codex-reset.com/tibo/x)
- L · [Codex Reset Index 节录](https://github.com/liyoungc/codex-reset-index/blob/main/data/resets.json)
- G · [监测日志](https://github.com/PengZoneLab/thsottiaux-Tibo-x-monitor/blob/master/logs/2026-10-18.md)
- R · [reCodex](https://recodex.lol/timeline)
- N · [Reset Radar](https://www.codexreset-news.com/?lang=en)
- W · [Reset Watch](https://crw.warpnav.com/history/)
- D · [Codex Radar](https://codexradar.com/en/)
