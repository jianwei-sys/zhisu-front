"""从后端 FastAPI 应用重新生成 docs/API.md 与 docs/openapi.json。

后端接口一改，就在前端仓库跑一次本脚本，不要手改 docs/API.md。

用法（PowerShell，需要后端仓库与本仓库同级）：
    $env:BACKEND_DIR = "C:\\Users\\Administrator\\Desktop\\zhisu-client-core"
    & "$env:BACKEND_DIR\\venv\\Scripts\\python.exe" scripts/gen-api.py

脚本会：
1. 用后端自己的 venv 解释器导入 app.main（需要 PYTHONPATH 指向后端根目录，脚本内已处理）；
2. 导出 openapi.json；
3. 递归展开 FastAPI 0.14x 的 _IncludedRouter，取每个路由的权限码（从依赖闭包里读）；
4. 生成按 tag 分组的 Markdown 接口清单。
"""
from __future__ import annotations

import json
import os
import sys
from collections import defaultdict
from pathlib import Path

BACKEND_DIR = Path(os.environ.get("BACKEND_DIR", "../zhisu-client-core")).resolve()
FRONT_DOCS = Path(__file__).resolve().parent.parent / "docs"

sys.path.insert(0, str(BACKEND_DIR))

from fastapi.routing import APIRoute  # noqa: E402

from app.main import app  # noqa: E402

OPEN_ONLY = "登录即可（无额外权限码）"


def collect_perms(dependant, acc: set[str]) -> None:
    """权限码藏在 require_permissions 返回的闭包里，逐层翻出来。"""
    for dep in dependant.dependencies:
        call = getattr(dep, "call", None)
        for cell in getattr(call, "__closure__", None) or ():
            try:
                value = cell.cell_contents
            except ValueError:
                continue
            if isinstance(value, (tuple, list)) and value and all(isinstance(v, str) for v in value):
                acc.update(value)
        collect_perms(dep, acc)


def iter_api_routes(routes, prefix: str = ""):
    """递归展开路由树，拼出带前缀的完整路径。"""
    for item in routes:
        if isinstance(item, APIRoute):
            yield prefix + item.path, item
            continue
        ctx = getattr(item, "include_context", None)
        sub_prefix = (getattr(ctx, "prefix", "") or "") if ctx is not None else ""
        inner = getattr(item, "original_router", None)
        if inner is not None:
            yield from iter_api_routes(inner.routes, prefix + sub_prefix)
        elif hasattr(item, "routes"):
            yield from iter_api_routes(item.routes, prefix + sub_prefix)


def schema_name(schema: dict) -> str:
    if not schema:
        return "-"
    if "$ref" in schema:
        return schema["$ref"].split("/")[-1]
    if schema.get("type") == "array":
        return f"{schema_name(schema.get('items', {}))}[]"
    if "anyOf" in schema:
        return " | ".join(schema_name(s) for s in schema["anyOf"])
    return schema.get("type", "-")


def main() -> None:
    spec = app.openapi()
    FRONT_DOCS.mkdir(parents=True, exist_ok=True)
    (FRONT_DOCS / "openapi.json").write_text(
        json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    rows: dict[str, list[dict]] = defaultdict(list)
    for path, route in iter_api_routes(app.router.routes):
        perms: set[str] = set()
        collect_perms(route.dependant, perms)
        summary = (
            (route.summary or route.description or "").splitlines()[0]
            if (route.summary or route.description)
            else ""
        )
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            op = spec["paths"].get(path, {}).get(method.lower(), {})
            body, resp_name = "-", "-"
            content = op.get("requestBody", {}).get("content", {})
            if content:
                body = schema_name(next(iter(content.values())).get("schema", {}))
            ok = op.get("responses", {}).get("200", {}).get("content", {})
            if ok:
                resp_name = schema_name(next(iter(ok.values())).get("schema", {}))
            tag = (op.get("tags") or ["其他"])[0]
            rows[tag].append(
                {
                    "method": method.upper(),
                    "path": path,
                    "summary": summary or "-",
                    "perms": "、".join(sorted(perms)) if perms else OPEN_ONLY,
                    "body": body,
                    "resp": resp_name,
                }
            )

    lines = ["# 智宿后端接口参考（自动生成）", ""]
    lines.append(f"> 由后端 `app.main:app` 的 OpenAPI 导出，共 {len(spec['paths'])} 条路径 / "
                 f"{sum(len(v) for v in rows.values())} 个操作。")
    lines.append("> 重新生成：`scripts/gen-api.py`（见文件头注释），**不要手改本文件**。")
    lines.append("")

    for tag in sorted(rows):
        lines.append(f"## {tag}")
        lines.append("")
        lines.append("| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |")
        lines.append("|---|---|---|---|---|---|")
        for r in sorted(rows[tag], key=lambda x: (x["path"], x["method"])):
            lines.append(
                f"| {r['method']} | `{r['path']}` | {r['summary']} | "
                f"`{r['perms']}` | {r['body']} | {r['resp']} |"
            )
        lines.append("")

    (FRONT_DOCS / "API.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"已写入 {FRONT_DOCS / 'API.md'} 与 openapi.json")
    print("模块：", ", ".join(sorted(rows)))


if __name__ == "__main__":
    main()
