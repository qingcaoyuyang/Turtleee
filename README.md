# 龟龟叠叠乐

按原版街机截图重画的叠叠乐小游戏：11 只乌龟——大脑袋、两个拳头、背后一整片扁宽的龟壳，
每只还按性格配了手部行头：雷霆龟红拳套配奶白腕口、桃桃龟棒棒糖加深红美甲、花花龟手捧雏菊、
海盗龟匕首、蒙面龟苦无、独角龟星杖、刺球龟短刀、铁甲龟圆盾、魔王龟三叉戟、金龙龟权杖、元气龟护腕。
鸭鸭用同一片龟壳当身体，只有头和手是鸭形：唐老鸭式宽喙（上喙中脊、鼻孔、上翘嘴角、张嘴露舌）、
羽毛质感的鸭头（羽冠+羽纹），翅膀当手，张开程度随大小变化。
标题页「角色」一行随时切换。
看准宽度比下面那只略小的一瞬间轻点落下，叠满 10 层通关。

## 在线地址

- 游戏：<https://tt.gesichen.top>
- GitHub：<https://github.com/qingcaoyuyang/Turtleee>
- 托管：Azure Static Web Apps 免费版（东亚区域）

推送到 GitHub `main` 分支后，GitHub Actions 会自动把根目录的 `index.html` 发布到 Azure。

## 玩

双击 `index.html` 就能玩，不用联网、不用安装任何东西。

- 空格 / 点画面：放下角色（龟龟或鸭鸭）
- 叠到第 5 只会触发 2 秒「龟龟狂暴了！」动效并自动继续；叠满 10 层抽幸运转盘
- 快捷键：C 投币、M 静音、B 音乐、Esc 返回
- 难度：小白 / 噩梦 / 地狱；乐园：阳光 / 糖果 / 星夜；角色：龟龟 / 鸭鸭
- 噩梦从第 7 只逐只加速，终速为旧街机难度终速的 1.6 倍
- 地狱从第 5 只加速，第 9 只进入随机乱速，第 10 只是离散闪烁、停留时长随机的变异龟
- 通关后输入名字上榜；三档难度分别排名，龟龟和鸭鸭共用同一难度榜
- 榜单先按通关用时排序，再比较完美次数、奖励和提交时间；前三名显示金、银、铜乌龟奖牌
- 通关榜、彩票和设置存在浏览器本地（localStorage），刷新页面不会丢

## 目录

```
index.html        游戏本体（单文件，字体已内嵌）
README.md         本说明
src/
  page.html       页面骨架：标题、HUD、狂暴提示、留名、榜单、各种弹窗
  styles.css      界面、狂暴动效、三档榜单与奖牌样式
  art.js          美术：角色、游乐园场景、特效
  game.js         玩法逻辑：难度、变异龟、榜单、转盘、存档
  build.py        打包脚本
  tests.py        回归测试
  verify2.py      几何校验
  duckflow.py     鸭鸭流程测试
  sheet.html      浏览器直接查看角色造型与表情
  shoot.py        截图小工具
  fonts/          字体文件（站酷快乐体、Baloo 2）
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
                                 # 也可以只跑某几项：real / flow / records / preview / fps
                                 # 换浏览器：BROWSER=firefox 或 BROWSER=webkit
```

## 字体与许可

- 站酷快乐体 ZCOOL KuaiLe、Baloo 2：SIL Open Font License 1.1，可随游戏自由分发。
- `fonts/` 里已带好这两个文件；万一缺失，`build.py` 会自动从 Google Fonts 下载。

## 存档键名

`mengshou_stack_prefs_v1`（设置）、`mengshou_stack_records_v1`（通关榜）——沿用原键名。
旧版非通关记录会保留在存储里，但不会混入新的三档通关榜。
