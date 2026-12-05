import os
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_BIN"),
        headless=True,
        args=["--no-sandbox"],
    )
    page = b.new_page(viewport={"width": 1440, "height": 960})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base)
    expect(page.get_by_role("heading", name="The study desk")).to_be_visible()
    page.get_by_role("link", name="에피소드 학습하기").click()
    expect(page.get_by_text("출처 확인", exact=True).first).to_be_visible()
    guide = page.locator(".guide")
    expect(guide.get_by_role("heading", name="시청 전 읽을 그림")).to_be_visible()
    guide.locator("summary").first.click()
    expect(guide.locator("details[open] p")).to_be_visible()
    page.get_by_role("button", name="학습 완료 표시").click()
    page.get_by_role("link", name="Vocabulary", exact=True).last.click()
    page.locator(".study-index summary").click()
    page.get_by_role("button", name="patronize", exact=True).click()
    expect(page.locator(":focus h3")).to_have_text("patronize")
    page.get_by_role("button", name="즐겨찾기", exact=True).first.click()
    page.get_by_role("button", name="복습 대상", exact=True).first.click()
    page.get_by_role("link", name="통합 항목 및 등장 기록").first.click()
    expect(page.get_by_role("heading", name="Study entry")).to_be_visible()
    page.get_by_role("link", name="Pilot · S01 · E01").click()
    page.get_by_role("link", name="Review & Quiz").click()
    page.get_by_role("button", name="I’m broke.").click()
    expect(page.get_by_text("정답입니다.", exact=False)).to_be_visible()
    page.get_by_role("link", name="Review", exact=True).click()
    page.get_by_role("button", name="즐겨찾기", exact=True).click()
    page.get_by_role("button", name="뜻 보기").click()
    expect(page.get_by_role("heading", name="지금 쓸 돈이 거의 없는")).to_be_visible()
    page.get_by_role("button", name="색상 모드 전환").click()
    theme = page.locator("html").get_attribute("data-theme")
    page.reload()
    expect(page.get_by_role("heading", name="Review", exact=True)).to_be_visible()
    assert page.locator("html").get_attribute("data-theme") == theme
    page.get_by_role("button", name="Search archive").click()
    page.locator("#query").fill("교대")
    assert page.locator(".hit").count() > 0
    page.locator(".hit").first.click()
    expect(page.locator("dialog")).not_to_be_visible()
    page.goto(base + "/#series")
    page.get_by_role("link", name="Season 2", exact=True).click()
    expect(page.get_by_text("이 시즌에 게시된 에피소드가 없습니다.")).to_be_visible()
    page.locator("#season-filter").select_option("1")
    expect(page.get_by_role("link", name="Pilot", exact=True)).to_be_visible()
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "/#home")
    expect(page.locator("h1")).to_have_text("The study desk")
    page.get_by_role("button", name="메뉴 열기").click()
    page.get_by_role("link", name="Morphology & Etymology", exact=True).click()
    page.get_by_role("link", name="suffix", exact=True).click()
    expect(page.get_by_role("heading", name="-er", exact=True)).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    print(
        "PASS home, episode, source links, done/save/review, entry backlinks, quiz, flashcards, persistence, global search, season selector and mobile navigation"
    )
    b.close()
