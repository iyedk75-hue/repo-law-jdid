ALLOWED_PAGE_SIZES = {10, 25, 50}
DEFAULT_PAGE_SIZE = 10


def normalize_per_page(value: int) -> int:
    return value if value in ALLOWED_PAGE_SIZES else DEFAULT_PAGE_SIZE
