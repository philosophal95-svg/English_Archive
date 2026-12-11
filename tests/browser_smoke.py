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
    rows = page.locator(".vocab-row")
    expect(rows.first.locator(".word-detail")).to_be_empty()
    expect(page.locator(".vocab-row[open]")).to_have_count(0)
    current_url = page.url
    page.locator(".word-query").fill("wore")
    expect(
        page.locator(".vocab-row:visible").first.locator("summary strong")
    ).to_have_text("wear")
    page.locator(".word-query").fill("")
    page.locator(".word-scope").select_option("episode")
    expect(page.locator(".vocab-row:visible").first.locator("summary")).to_contain_text(
        "marry the ketchups"
    )
    page.locator(".word-scope").select_option("")
    row = (
        page.locator(".vocab-row")
        .filter(has=page.get_by_text("broke", exact=True))
        .first
    )
    row.locator("summary").focus()
    page.keyboard.press("Enter")
    row.get_by_role("button", name="즐겨찾기", exact=True).click()
    row.get_by_role("button", name="복습 대상", exact=True).click()
    expect(row).to_have_attribute("open", "")
    assert page.url == current_url
    row.get_by_role("link", name="통합 항목 및 등장 기록").click()
    expect(page.get_by_role("heading", name="Study entry")).to_be_visible()
    page.get_by_role("link", name="Pilot · S01 · E01").click()
    page.get_by_role("link", name="Review & Quiz").click()
    page.locator(".quiz-row > summary").first.click()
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
    suffix = page.locator(".vocab-row").filter(has=page.get_by_text("-er", exact=True))
    suffix.locator("summary").click()
    expect(suffix.locator(".word-origin").first).to_contain_text("Pilot")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(base + "/#vocabulary")
    page.locator(".word-query").fill("clientele")
    row = page.locator(".vocab-row:visible")
    expect(row).to_have_count(1)
    row.locator("summary").click()
    expect(row.locator(".word-origin")).to_contain_text("Pilot")
    expect(row.get_by_text("자체 작성 예문")).to_be_visible()
    assert page.url.endswith("#vocabulary")
    row.locator("summary").click()
    expect(row.locator(".word-detail")).not_to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(base + "/#culture")
    page.locator(".word-query").fill("Layaway and the five-dollar spoon")
    culture = page.locator(".vocab-row:visible")
    culture.locator("summary").click()
    expect(culture.locator("table")).to_be_visible()
    expect(culture.locator("tbody tr")).to_have_count(3)
    culture.locator(".field-figure summary").click()
    expect(culture.locator(".field-figure details[open] p")).to_be_visible()
    culture.locator(".word-origin").click()
    assert page.url.endswith("s01e10/culture")
    for episode, term in [
        ("01", "Uniform, stain and status"),
        ("10", "Santaland as a workplace"),
    ]:
        page.goto(base + f"/#episode/2-broke-girls-s01e{episode}/culture")
        page.locator(".word-query").fill(term)
        visual = page.locator(".vocab-row:visible")
        visual.locator("summary").click()
        expect(visual.locator("figure img")).to_be_visible()
        visual.locator("figure img").evaluate("img => img.decode()")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(base + "/#episode/2-broke-girls-s01e10/quiz")
    quiz = page.locator(".quiz-row").first
    quiz.locator("summary").click()
    quiz.get_by_role("button", name="살 형편이 되는가").click()
    expect(quiz.locator(".feedback")).to_contain_text("정답입니다")
    expect(quiz).to_have_attribute("open", "")
    page.goto(base + "/#episode/2-broke-girls-s01e11/vocabulary")
    page.locator(".word-scope").select_option("lexical-target")
    page.locator(".word-query").fill("stoop")
    visible = page.locator(".vocab-row:visible")
    expect(visible).to_have_count(1)
    expect(visible.locator(".word-gloss")).to_contain_text("집 앞")
    page.locator(".word-scope").select_option("")
    expect(page.locator(".vocab-row:visible")).to_have_count(2)
    page.goto(base + "/#episode/2-broke-girls-s01e11/culture")
    page.locator(".word-query").fill("A New York stoop")
    visual = page.locator(".vocab-row:visible")
    visual.locator("summary").click()
    visual.locator("figure img").evaluate("image => image.decode()")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for episode_id, term, gloss in [
        ("2-broke-girls-s01e01", "paycheck", "급"),
        ("2-broke-girls-s01e10", "repossessed", "회수"),
        ("2-broke-girls-s01e11", "hooves", "발굽"),
    ]:
        page.goto(base + "/#episode/" + episode_id + "/word-index")
        page.locator(".word-query").fill(term)
        hit = page.locator(".vocab-row:visible").first
        expect(hit.locator("summary")).to_contain_text(gloss)
        hit.locator("summary").click()
        expect(hit.locator(".word-detail")).to_contain_text(term)
        expect(hit.get_by_role("link", name="통합 항목 및 등장 기록 →").last).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(base + "/#episode/2-broke-girls-s01e11/vocabulary")
    page.locator(".word-query").fill("snowsuits")
    expect(page.locator(".vocab-row:visible").first).to_contain_text("방한")
    assert not errors, errors
    print(
        "PASS home, episode, source links, done/save/review, entry backlinks, quiz, flashcards, persistence, global search, season selector and mobile navigation"
    )
    b.close()
