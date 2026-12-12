# 产品发布与更新接口

站主进入「工作台 → 版本发布」，关联已发布的作品，设置固定产品标识。点击「新建版本」，选择稳定版、测试版或每日构建，逐行填写更新日志。可以先存草稿，再编辑发布。撤回后，作品页和更新接口只展示仍公开的版本，站内下载会重新核对发布状态。

「添加下载源」支持上传文件或填写直链。每个来源单独设置名称、平台、架构、包类型。上传文件限制 512 MiB，存入 `UPLOAD_DIR/packages`，由服务端计算 SHA-256 和文件大小。部署时同步持久化目录，确认 CDN 允许所需请求体大小。更新包的 `fromVersion` 用于精确匹配已安装版本，留空表示通用更新包。低于 `minimumVersion` 的客户端只接收完整安装包或压缩包。`mandatory` 由客户端执行。站点负责分发，差分包由软件构建流程生成。

作品集中的项目仍由 `projects` 内容集合维护。需要提供安装包的项目在 `products` 表中建立一条记录，再为它创建版本和下载资产。发布记录的 `assets` 同时支持安装包、增量更新包和压缩包，客户端只需要按平台和架构请求更新接口。

## 创建产品

管理员会话下调用 `POST /api/v1/products`。

```json
{
  "slug": "my-app",
  "projectId": "my-app",
  "name": "My App",
  "summary": "A small desktop tool.",
  "visibility": "published"
}
```

`projectId` 对应作品集项目的 `id`。作品集优先展示稳定版，其他版本在详情中展开。

## 创建版本

管理员会话下调用 `POST /api/v1/products/my-app/releases`。

```json
{
  "version": "1.4.0",
  "channel": "stable",
  "notes": ["新增快速搜索", "修复启动时的同步问题"],
  "releasedAt": "2026-12-11T08:00:00.000Z",
  "minimumVersion": "1.2.0",
  "mandatory": false,
  "visibility": "published",
  "assets": [
    {
      "id": "windows-x64-installer",
      "platform": "windows",
      "architecture": "x64",
      "kind": "installer",
      "filename": "my-app-1.4.0-win-x64.exe",
      "url": "https://downloads.example.com/my-app/1.4.0/my-app-1.4.0-win-x64.exe",
      "bytes": 73400320,
      "sha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    }
  ]
}
```

## 客户端检查更新

客户端请求 `GET /api/v1/updates/my-app?version=1.3.0&platform=windows&arch=x64&channel=stable`。读取 `data.updateAvailable`、`data.release.notes` 和首选的 `data.asset.url`。同版本的全部兼容来源在 `data.release.assets` 中，按匹配度排序。下载后比对 `sha256` 和文件大小再安装。没有兼容的新包时 `release` 和 `asset` 为 `null`。接口允许跨域读取。
