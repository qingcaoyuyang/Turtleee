# 龟龟叠叠乐

按原版街机截图重画的叠叠乐小游戏：11 只乌龟——大脑袋、两个拳头、背后一整片扁宽的龟壳，
每只还按性格配了手部行头：雷霆龟红拳套配奶白腕口、桃桃龟棒棒糖加深红美甲、花花龟手捧雏菊、
海盗龟匕首、蒙面龟苦无、独角龟星杖、刺球龟短刀、铁甲龟圆盾、魔王龟三叉戟、金龙龟权杖、元气龟护腕。
鸭鸭用同一片龟壳当身体，只有头和手是鸭形：唐老鸭式宽喙（上喙中脊、鼻孔、上翘嘴角、张嘴露舌）、
羽毛质感的鸭头（羽冠+羽纹），翅膀当手，张开程度随大小变化。
标题页「角色」一行随时切换。
看准宽度变化的一瞬间轻点落下。普通难度叠满 10 层通关；末日难度会在第 10 层后反转，
接下来的每只都必须比下面更大，最终叠成 20 层的沙漏。

## 在线地址

- 游戏：<https://tt.gesichen.top>
- GitHub：<https://github.com/qingcaoyuyang/Turtleee>
- 前端托管：Azure Static Web Apps 免费版（东亚区域）
- 全服榜 API：Azure Functions + Azure Table Storage（东亚区域）

推送到 GitHub `main` 分支后，GitHub Actions 会同时发布前端和榜单 API。

## 玩

双击 `index.html` 就能玩，不用安装任何东西；读取或提交全服榜时需要联网。

- 空格 / 点画面：放下角色（龟龟或鸭鸭）
- 叠到第 5 只会触发 2 秒「龟龟狂暴了！」动效并自动继续；普通难度叠满 10 层抽幸运转盘
- 快捷键：C 投币、M 静音、B 音乐、Esc 返回
- 难度：小白 / 噩梦 / 地狱 / 末日；乐园：阳光 / 糖果 / 星夜；角色：龟龟 / 鸭鸭
- 噩梦从第 7 只逐只加速，终速为旧街机难度终速的 1.6 倍
- 地狱从第 5 只加速；第 9 只红龟只比第 8 只快一点，以平滑加速度和减速度改变节奏，不做无法看清的高速闪动；第 10 只是离散闪烁、停留时长随机的变异龟
- 末日前 10 层与地狱一致；第 10 只金龙龟后出现反转提示，第 11 只起上层必须比下面至少大 3%，每层还会继续提速，直到叠满 20 层
- 通关后输入名字上榜；四档难度分别排名，龟龟和鸭鸭共用同一难度榜
- 能量值等于全部层平均覆盖率乘以 1000：10 层全部 100% 为 1000，一只 80%、其余 100% 为 980；末日 20 层一只 80%、其余 100% 为 990
- 全服榜先按能量从高到低排名，能量相同时再比较通关用时；前三名显示金、银、铜乌龟奖牌
- 全服榜保存在 Azure Table Storage，所有玩家共享且长期保留；彩票和设置仍保存在浏览器本地
- 正式榜采用服务器开局凭证、逐层操作回执与完整 10/20 层回放验证；客户端不提交能量、覆盖率、完美次数或通关用时
- 服务器只接受已通过回放验证的成绩，并把模拟结果与运行凭证绑定；同一局只能上榜一次
- 通关后只需输入名字即可上榜，不加载第三方真人验证，也不要求能访问境外网络；服务器仍会校验本局运行凭证与完整回放
- 生产域名拒绝声明为自动化或 Headless 的浏览环境；宽度仪只在 Canvas 内渲染，不再向 DOM 暴露百分比和指针位置
- 每层只采集匿名的指针运动摘要：事件是否由浏览器原生生成、移动路径与时间间隔；不采集键盘内容或身份信息
- 服务端会独立检查全部落点是否出现机械级重复，再与合成事件、无变化点击、固定直线轨迹交叉判定；删除前端遥测也绕不过几何检查
- 高置信自动化成绩仍可提交，但只能进入独立的「外挂耻辱榜」，不会进入正式榜；耻辱榜按难度隔离、公开展示隔离原因且没有排位奖励
- 只凭“得分高”不会定罪；普通高手有自然误差和真人输入轨迹时仍进入正式榜
- 旧版及未通过服务器回放验证的成绩继续保留在 Azure 表中，但不会进入正式榜；正式榜只展示验证协议版本 3 的成绩
- 调试结算入口只在本地文件、`localhost` 和 `127.0.0.1` 可用，线上域名不会暴露；`?offline=1` 只进入本地练习榜

## 目录

```
index.html        游戏本体（单文件，字体已内嵌）
README.md         本说明
src/
  page.html       页面骨架：标题、HUD、狂暴提示、留名、榜单、各种弹窗
  styles.css      界面、狂暴动效、四档榜单与奖牌样式
  art.js          美术：角色、游乐园场景、特效
  game.js         玩法逻辑：难度、变异龟、榜单、转盘、存档
  build.py        打包脚本
  tests.py        回归测试
  verify2.py      几何校验
  duckflow.py     鸭鸭流程测试
  sheet.html      浏览器直接查看角色造型与表情
  shoot.py        截图小工具
  fonts/          字体文件（站酷快乐体、Baloo 2）
api/
  src/functions/leaderboard.js  全服榜查询与提交接口
  src/functions/runs.js         开局、逐层操作、自动化拦截与通关回放接口
  src/lib/gameplay.js           服务器端难度、随机轨迹与 10/20 层回放
  src/lib/behavior.js           几何重复、行为证据与外挂高置信隔离
  src/lib/ranking.js            能量计算与排名规则
  src/lib/security.js           凭证哈希、设备绑定、自动化信号与 CORS
  src/lib/tables.js             Azure Table Storage 连接
  test/                           API 单元测试
```

## 改完重新打包

```bash
pip install fonttools brotli     # 只需要装一次
python3 src/build.py             # 重新生成根目录的 index.html
```

只改文案的话，也可以直接编辑 `index.html`；如果用到新字，下次打包会自动补进字体。

## 跑测试（可选）

```bash
pip install playwright
playwright install chromium
python3 src/tests.py             # 不带参数 = 全跑
                                 # 也可以只跑某几项：real / flow / records / human / anticheat / mutation / chaos / doom / preview / fps
                                 # 换浏览器：BROWSER=firefox 或 BROWSER=webkit
npm test --prefix api            # 服务器回放、能量与排名规则测试
```

## 字体与许可

- 站酷快乐体 ZCOOL KuaiLe、Baloo 2：SIL Open Font License 1.1，可随游戏自由分发。
- `fonts/` 里已带好这两个文件；万一缺失，`build.py` 会自动从 Google Fonts 下载。

## 存档键名

`mengshou_stack_prefs_v1`（设置、彩票）继续保存在浏览器本地。
`mengshou_stack_records_v1` 只用于 `?offline=1` 的本地测试模式；正式站点使用 Azure Table Storage 的
`leaderboard` 表和临时 `leaderboardruns` 校验表。
