# 岛闻 · 各地诡异杂谈

现有 500 篇，覆盖 27 个省级地区和 144 个不同坐标。前 50 篇收录民间传说、古典志怪、都市传闻和地方奇闻，部分选题来自[第十三层公开地图](https://map.dishisanceng.com/preview.php)，结合地方志、文博资料和报道独立撰写。新增 450 篇来自[维基文库《太平广记》](https://zh.wikisource.org/zh-hans/太平廣記)，收录有地名线索的古籍原文，逐篇链接卷次和篇目，古籍内容按志怪文学呈现。

[posts.json](./posts.json) 按省级行政区码排序。每条记录的 `post` 可直接作为 `POST /api/post/add` 的请求体，分类为 `oddities`，含 `regionCode`、`latitude`、`longitude`、标题、正文和标签。地点名称及来源链接保存在记录外层，地点和正文来源也写入帖子正文。

地图坐标采用 GCJ‑02，最多保留六位小数。较早条目的公开地标坐标由腾讯位置服务从 WGS‑84 转换，后续条目主要使用腾讯位置服务按名称或地址查询的地点坐标，乐山大佛使用高德地图的公开点位。古籍批次使用对应古地名的现代公开景区、遗址或博物馆作参照，正文注明原文地名与图钉用途，多篇可共用一个实际地标。地标范围和原始测点精度决定实际定位误差。

## 导入

在项目根目录运行 `node docs/collections/island-oddities/publish.mjs`，会校验本批数据并列出待导入条目，不需要会话。

发布时使用已登录发布账号的 Sa-Token 请求头名和值，通过当前进程的 `ISLAND_ODDITIES_TOKEN_NAME` 和 `ISLAND_ODDITIES_TOKEN` 提供，再运行 `node docs/collections/island-oddities/publish.mjs --publish https://api.yucoder.cn`。测试环境可传入对应的 HTTPS 地址。发布前核验账号身份并检查同地区同分类的同名帖子。相同内容与点位已存在时跳过，同名内容不一致时在写入前停止。

导入逐篇提交，遇到失败会停止。每次成功提交后从详情接口回读，核对分类、地区及坐标。重复运行可核对已发布条目并继续。同一环境一次只运行一个导入进程。
