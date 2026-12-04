"""Synthetic, non-sensitive fixtures. Run: uv run --with pillow benchmarks/generate.py."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).parent / "samples"
ROOT.mkdir(exist_ok=True)
FONT = "/System/Library/Fonts/Supplemental/Arial.ttf"
MONO = "/System/Library/Fonts/Menlo.ttc"

def sample(name, size, blocks, background="white", foreground="black"):
    image = Image.new("RGB", size, background)
    draw = ImageDraw.Draw(image)
    text = []
    for x, y, font_size, lines, mono in blocks:
        font = ImageFont.truetype(MONO if mono else FONT, font_size)
        for line in lines:
            draw.text((x, y), line, fill=foreground, font=font)
            y += round(font_size * 1.65)
            text.append(line)
    image.save(ROOT / f"{name}.png")
    (ROOT / f"{name}.txt").write_text("\n".join(text) + "\n")

sample("text", (1400, 1800), [(80, 80, 32, [
    "Project notes: Orchard migration", "December 3, 2026", "",
    "The team will move the archive on Friday morning.",
    "Before starting, verify all 48 folders and 216 documents.",
    "Keep the original files until the checksum report passes.",
    "Contact: alex@example.org. Reference: ORC-2048.", "",
    "Next steps", "1. Export the current settings.",
    "2. Copy the archive to the new storage volume.",
    "3. Compare file counts and SHA-256 checksums.",
    "4. Ask the owner to confirm access.", "",
    "Estimated duration: 90 minutes. Budget: $125.50.",
    "The backup window starts at 09:30 and ends at 11:00.",
    "Keep punctuation, numbers, and email addresses intact."
], False)])
sample("receipt", (760, 1400), [(55, 45, 27, [
    "HARBOR MARKET", "123 Pine Street", "Seattle WA 98101", "206-555-0142", "",
    "12/03/2026  10:42 AM", "Receipt # 004817", "Cashier: Jamie", "",
    "Coffee beans       $18.50", "Oat milk            $4.25", "Apples 2 lb         $5.98",
    "Bread               $6.00", "", "Subtotal           $34.73", "Sales tax           $3.56",
    "TOTAL              $38.29", "VISA **** 1234     $38.29", "", "Thank you for shopping!"
], True)], background="#f3efdf")
sample("screenshot", (1500, 1000), [(50, 40, 28, [
    "Build dashboard", "Repository: orchard-service", "Branch: main", "Commit: a1b2c3d", "",
    "Workflow                 Status       Duration", "Typecheck                Passed       12s",
    "Unit tests               Passed       38s", "Integration tests        Passed       1m 24s", "",
    "Tests: 124 passed, 0 failed, 2 skipped", "Last updated: December 3, 2026 at 10:45 AM", "",
    "View logs    Download artifacts    Run again"
], True)], background="#16202b", foreground="#e8edf3")
for page in (1, 2):
    sample(f"columns-{page}", (1700, 2200), [
        (70, 60, 32, [f"SAMPLE SERVICE STATEMENT - PAGE {page}", "Fictional data for OCR testing"], False),
        (70, 230, 29, ["CLIENT", "Alex Example", "42 Cedar Avenue", "Seattle WA 98101", "",
            "SERVICE", "Consultation 60 minutes", "Follow-up 30 minutes", "Records review", "",
            "REFERENCE", f"Statement ST-2026-00{page}", "Issued 12/03/2026", "Due 01/03/2027"], False),
        (930, 230, 29, ["PROVIDER", "Orchard Services", "500 Lake Road", "Portland OR 97201", "",
            "AMOUNT", "$150.00", "$75.00", "$25.00", "", "PAYMENT", "Subtotal $250.00",
            "Paid $100.00", "Balance $150.00"], False),
        (70, 1500, 29, ["NOTES", "This statement contains no real personal or medical information.",
            "Please include the statement number with your payment.",
            "Questions: billing@example.org or 503-555-0100.", "Thank you."], False)
    ])
