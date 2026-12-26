"""回归用例公用小工具：统一「等一等再说」的做法，别再各写一套固定 wait_for_timeout。

用法：from helpers import PORT, wait_state, settle, canvas_rect, touch
"""
import os

PORT = os.environ.get("PORT", "8770")
CHROMIUM = os.environ.get("CHROMIUM") or None


async def settle(pg, ms=300):
    """等一小段，仅用于纯动画/防抖，不要用它等数据就绪。"""
    await pg.wait_for_timeout(ms)


async def wait_state(pg, expr, timeout=4000):
    """等条件成立，返回 True/False（不抛异常）。CI 并发跑时用它替代固定 sleep。"""
    try:
        await pg.wait_for_function(expr, timeout=timeout)
        return True
    except Exception:
        return False


async def canvas_rect(pg, sel="#osu-cv"):
    return await pg.evaluate(
        "(s)=>{const c=document.querySelector(s);const b=c.getBoundingClientRect();"
        "return {x:b.x,y:b.y,w:b.width,h:b.height};}", sel)


async def touch(cdp, kind, pts):
    """CDP 触屏事件；无活跃触点时 touchEnd 会被拒绝，调用方自行 try/except。"""
    await cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": pts})
