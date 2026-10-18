# HobbyStacks 投稿画面

## 画面プレビュー

1. `npm run preview:build` で記事一覧と管理画面をプレビュー用フォルダに生成します。
2. `npm run preview:serve` で `127.0.0.1` のローカルサーバーを起動します。
3. `http://127.0.0.1:4173/admin/?preview=1` を開くとDecap CMSの画面を確認できます。

プレビューモードは `test-repo` バックエンドを使います。記事データや画像を保存せず、画面を再読み込みすると入力内容は消えます。

## 公開サイトで使うための設定

`config.yml` は `turbo_site_id` が設定されるまでログインできません。Decap Turboでサイトを登録してIDを設定し、GitHubリポジトリへのアクセスを接続してから使います。サイトIDや認証情報は公開しない秘密情報ではありませんが、認証情報をリポジトリに書かないでください。

## 自動生成とGitHub Pages公開

記事データの保存をきっかけに `main` が更新されると、`.github/workflows/pages.yml` が `content/posts` とタグ情報からサイトを生成し、GitHub Pagesへ公開します。ビルド結果は `dist/` に作られ、ローカルプレビューは従来どおり `_preview/` に作られます。`CNAME` がある場合は公開物にも含めます。

### 初回だけ必要なGitHub設定

1. GitHubリポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に切り替えます。
2. Actionsの実行後、リポジトリの **Actions** タブで `Build and publish HobbyStacks` が成功したことを確認します。
3. ドメイン `hattikun.dev` はPages設定に登録済みの状態を保ちます。DNS側を変更する必要はありません。

GitHub Pagesの公開元をActionsへ切り替えるまでは、現在のブランチ公開が続きます。ワークフロー追加だけでは本番公開元は切り替わりません。

### 投稿画面の接続

Decap Turboでサイトを作成し、GitHubリポジトリへの接続を完了するとサイトIDが発行されます。そのIDを `admin/config.yml` の `turbo_site_id` に設定してください。記事の保存はGitHubへの変更として記録され、その更新から上記ワークフローが走ります。Turboサイトの作成とGitHub接続はDecapの画面で行うため、このリポジトリだけから完了することはできません。

### 画面確認と公開動作

```sh
npm run preview:build
npm run preview:serve
```

`http://127.0.0.1:4173/admin/?preview=1` は保存を行わない画面確認用です。生成先を変えてビルドする場合は `npm run build` を使います。
