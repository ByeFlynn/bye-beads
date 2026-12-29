# 拼豆乐园 · 云上岛

一款用 Three.js 制作的 3D 亲子拼豆游戏。穿过云海，跟着小向导沿粉色小路逛小岛。你可以用彩豆拼一颗爱心，也可以把自己的画变成图纸，打印出来和家人一起做。

**[下载离线游戏](https://github.com/ByeFlynn/bye-beads/raw/refs/heads/main/build/拼豆乐园.html)** · [查看玩法](玩法说明.md) · [本地构建](#本地构建)

下载后，用支持 WebGL 2 的 Chrome 打开 `拼豆乐园.html` 即可游玩，无需安装或登录。已克隆仓库的玩家可以直接打开 `build/拼豆乐园.html`。

开场从薄云上方俯瞰群岛，约 4.8 秒降到小岛。可点击「跳过开场」，也可以在「切换时光」里选「重看云海开场」。打开系统的减少动态效果选项后，游戏会直接进入全景，工坊外景的循环动作也会暂停。

在岛上放大看，材料商店的彩盒会依次滑出，创作工坊的彩笔会在屋顶拼出彩虹。拼豆工坊的机械臂会逐颗放豆，热压机则会推入底板、合模再送出成品。这些外景演示不消耗背包材料，也不改变作品进度。

点击岛中央的「水上乐园」，可以转动视角看彩虹水门和拼豆喷水塔。轻点池水会溅起水花，打开「大喷泉」和「泡泡雨」还能改变喷水高度和泡泡数量。

![四间工坊环绕水上乐园，北侧木桥连接萌宠屋和游乐场](docs/island.jpg)

## 把图片变成拼豆

在创作工坊点击「图片变拼豆」。拖入或粘贴一张图片，选好尺寸，左右移动分隔线对照原图和图纸。选「原彩」保留照片的明暗，或试试「鲜明」「奶油」「复古」。还可以控制使用的颜色数量、细节增强、渐变混色、饱和度和对比度。

![游乐场的原图和拼豆效果对照](docs/photo.jpg)

长宽各支持 8 到 240 格。锁定比例时，点 240 把长边设为 240 格。要铺满正方形，可以解除锁定，选择 240 和「居中裁切」。点「保存 PNG」直接下载透明底图片，满板输出 3840 × 3840 像素。点「应用到画板」即可继续编辑和领料。

## 木桥对面的两个小岛

| [萌宠屋](docs/pets.jpg) | [游乐场](docs/playground.jpg) |
| --- | --- |
| ![猫耳小屋和玩耍的小动物](docs/pets.jpg) | ![彩虹城堡和海洋球池](docs/playground.jpg) |
| 给小狗喂点心，抛球逗三花猫，或请它滑滑梯。 | 玩彩虹滑梯、旋转木马、秋千和海洋球。 |

点路牌进入小岛，可以拖动环看，滚轮或双指缩放。点「拍成拼豆」会把当前镜头直接送到图片工作台，画面里不会带上导航按钮。

## 第一次玩，先拼一颗爱心

点击岛上右上角的「拼豆工坊」，选择「手工拼豆」里的「爱心糖」。选好颜色，在虚线圈里点一下，或沿着同色格子划过去。想看机械臂工作，随时点「自动拼豆」，它会接着拼完剩下的部分。

拼好后送往热压定型机，成品会自动存进「我的作品」。可以导出 PNG 图片，或下载 A4 PDF 图纸。游戏里的热压是虚拟演示，现实中的熨烫请交给家长。

## 逛逛岛上的四个房间

点建筑，小向导会沿路走到门口。点路牌可以直接进屋。进门后拖动画面，就能 360° 环看房间。

| 创作工坊 | 材料商店 |
| --- | --- |
| ![创作工坊里的图纸库和画板](docs/studio.jpg) | ![材料商店的货架和空中展品](docs/shop.jpg) |
| 从 5 类共 20 张图纸中挑选，用 100 色画板自由绘制，或导入照片生成图案。 | 从货架选彩豆，也可以按图纸一键补齐，等小车送货。 |
| **拼豆工坊** | **热压定型机** |
| ![彩虹装配台与拼豆机械臂](docs/beads.jpg) | ![热压机模拟加热过程](docs/press.jpg) |
| 选方形、圆形或六边形底板。默认手工拼豆，可以中途切换自动拼豆。 | 观察压板合拢和彩豆融合的过程，完成后去画廊查看作品。 |

> 这是本地单人游戏。图片在浏览器内处理，草稿、作品和进度保存在当前浏览器。移动游戏文件、换浏览器或清除浏览数据后，原存档可能无法读取。重要作品建议另存一份图片或图纸。

## 本地构建

使用 Node.js 和 npm。已用 Node.js 22 验证。

```sh
npm ci
npm run build
```

构建产物为 `build/拼豆乐园.html`，所有脚本和游戏素材均内嵌在这个文件中。

## 项目结构

| 代码 | 作用 |
| --- | --- |
| src/main.js | 页面切换、本地存档、材料记录、每日奖励、一次性定型结算 |
| src/island.js、src/routes.js | 岛上交互、道路寻路、两种送货车和订单队列 |
| src/rooms.js、src/interior.js、src/lenses.js、src/softlight.js | 进屋过场、相机、物件拾取、角色运动、投影与环境遮挡 |
| src/craftroom.js、src/desk.js | 工坊模型和三维放豆工作台 |
| src/storeroom.js、src/floatstock.js | 店内货柜、悬挂展品、抽屉与装车 |
| src/millroom.js、src/hand.js、src/board.js | 拼豆工坊、热压间、手工放豆、续拼、自动接续和三维底板调整 |
| src/toys.js、src/breeze.js | 人物步态、货车车轮与装卸、蝴蝶和水面 |
| src/roam.js、src/clouds.js | 解压静态几何、深度判断、双向投影、实时光照与穿云过场 |
| src/workshops.js | 复用岛屿网格的活动零件、机械臂关节、传送带和四座工坊的外景动效 |
| src/park.js、src/park-shore.js、src/park-swimmers.js、src/park-water.js | 乐园模型、岸边设施、戏水游客、喷泉和水面 |
| src/park-view.js、src/park-ui.js、src/park.css | 乐园镜头、触摸交互和栏目入口 |
| src/neighbors.js、src/outing.js、src/pets.js、src/playground.js | 跨岛模型、宠物、游乐设施、取景和互动 |
| src/photo.js、src/photo-palette.js | 图片取景、色卡匹配、细节和渐变、对比预览 |
| src/dense-board.js、src/hand-archive.js | 大板着色器、落豆顺序、分块保存手工进度 |
| src/editor.js、src/templates.js | 画板、导图、草稿本、内置图纸 |
| src/shop.js、src/machines.js | 补给、拼豆校验、手动调整、虚拟热压 |
| src/gallery.js、src/preview.js、src/export.js | 画廊、作品墙、立体预览、图纸和海报 |
| assets | 已制作的全景、模型、角色和车图集，可直接打包 |
| export.py、wide.py、sprites.py | 用 Blender 重新导出漫游模型、渲染角色图集的辅助脚本 |

## 更新美术资源

打包已有资源时无需 Blender。仓库包含游戏运行所需的模型和贴图。可编辑的 Blender 工程与建模源码另行保存。若持有这两项原始文件，需要重建素材时，在 Mac 上将「拼豆乐园·绒感版源码.zip」解压到与本项目平级的 bead-isle-1226 目录，并把「拼豆乐园·绒感岛.blend」与「拼豆乐园·绒感全景.png」放在该目录。保持原镜头、材质、集合名称与坐标系。确保 Blender 可以访问这些文件，再从本项目根目录执行下列命令。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b -t 6 --factory-startup --disable-autoexec ../bead-isle-1226/拼豆乐园·绒感岛.blend --python-exit-code 1 -P export.py
/Applications/Blender.app/Contents/MacOS/Blender -b -t 6 --factory-startup --python-exit-code 1 -P sprites.py
/Applications/Blender.app/Contents/MacOS/Blender -b -t 7 --factory-startup --disable-autoexec ../bead-isle-1226/拼豆乐园·绒感岛.blend --python-exit-code 1 -P wide.py
/Applications/Blender.app/Contents/MacOS/Blender -b -t 6 --factory-startup --disable-autoexec ../bead-isle-1226/拼豆乐园·绒感岛.blend --python-exit-code 1 -P wide.py -- --rear
cwebp -quiet -q 98 -m 6 -sharp_yuv clear.png -o assets/bay.webp
cwebp -quiet -q 95 -m 6 -sharp_yuv rear.png -o assets/rear.webp
cwebp -quiet -q 95 ../bead-isle-1226/拼豆乐园·绒感全景.png -o assets/island.webp
cwebp -quiet -q 96 sprites.png -o assets/sprites.webp
ffmpeg -y -loglevel error -i sprites.png -vf crop=192:192:0:0 -frames:v 1 assets/guide.png
npm run build
```

## 设计约定

| 项目 | 本地配置 |
| --- | --- |
| 存档键 | bead-isle-web-v1 |
| 手工进度 | bead-island.hand.v1，按图案和板型保存。小板延续最近 24 份的规则，超过 48 格的大板按 1024 颗一块保存 |
| 岛屿材质 | 正面 4608 × 3072，背面 3072 × 2048。关闭 Blender 景深，使用深度图剔除被遮挡的表面 |
| 网格 | 新建画布和图片画板横纵各 8 至 240 格，体验包另有小图，内部色号 0 至 99，null 是空格，显示编号从 1 开始 |
| 内置图纸 | 5 类共 20 张 |
| 底板 | 方形、圆形、六边形。以原网格中心位置裁切轮廓 |
| 钱包 | 初始 30 金币，每日两项任务各奖励 10 金币，每周首次报名 5 金币 |
| 队列 | 物料车与底板车各一辆，同车型优先匹配最近空车，装货前可合并同路线请求 |
| 图纸导出 | A4 PDF 与成品 PNG，均在本地生成 |
| 浏览器 | 以 Chrome 测试，漫游需要 WebGL 2 和 DecompressionStream |

室内由 Three.js 程序建模，未写回原 Blender 岛屿文件。参考《拼豆小游戏设计》8 的商店，9 和 10 的创作工坊，11 的压机房，5、6、12、13 的设备及配件。18 张《修改首页风格》作为暖木和交互视觉参考。

## 测试

在仓库根目录执行。浏览器测试先运行 `npm install --no-save --package-lock=false playwright`。脚本使用独立上下文，默认使用 macOS 的 Google Chrome。在 Windows PowerShell 里可先设置 `$env:CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe'`。

若重新导出 `assets/isle.gz`，请同步检查 `src/workshops.js` 中的网格索引区间和关节位置。模型总量不匹配时会保留静态建筑。

| 命令 | 用途 |
| --- | --- |
| node 测试/workshops-test.mjs | 校验实心网格拆分、四座工坊行程、机械臂关节和减少动态效果选项，无需浏览器 |
| node 测试/photo-test.cjs | 验证原图比例、满板 57,600 颗、PNG 尺寸、补料、热压与重新加载。追加 `mobile` 或 `lite` 可切换测试环境 |
| node 测试/outing-test.cjs | 两岛进入、设施互动、转动、截图做拼豆和返回，支持 `mobile` 或 `lite` |
| node 测试/park-test.cjs | 水上乐园、打卡海报、作品墙、任务与返回小岛，追加 `mobile` 模拟竖屏或 `lite` 检查静态全景 |
| node 测试/flight-test.cjs | 云海开场、3D 环看、回正、重播、商店悬挂物和门厅 |
| node 测试/walkthrough.cjs | 选图、改画与撤销、补料、换板、转自动、微调、热压到收藏 |
| node 测试/walkthrough.cjs mobile | 在竖屏触控模拟环境走通创作与收藏 |
| node 测试/manual-test.cjs | 手工放豆、撤销、断点续拼、手工完成及自动接力 |

没有云端账号、内容审核、真实支付或订单服务。面向公众开放之前需单独落实这些服务与儿童隐私保护。
