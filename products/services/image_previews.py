"""Optional local WebP previews. Catalog reads never transcode images."""
from pathlib import Path

from django.core.files.base import ContentFile
from PIL import Image, ImageOps

SIZES = {"card": 480, "large": 960}


def targets(field):
    if not field:
        return {}
    try:
        source = Path(field.path)
        version = source.stat().st_mtime_ns
    except (OSError, NotImplementedError, ValueError):
        return {}
    return {
        key: f"{field.name}.{version}.{size}.webp"
        for key, size in SIZES.items()
    }


def preview_urls(field):
    return {
        key: field.storage.url(name)
        for key, name in targets(field).items()
        if field.storage.exists(name)
    }


def generate_previews(field):
    from io import BytesIO

    pending = {key: name for key, name in targets(field).items() if not field.storage.exists(name)}
    if not pending:
        return 0
    count = 0
    with field.open("rb") as file, Image.open(file) as raw:
        if getattr(raw, "is_animated", False):
            return 0
        source = ImageOps.exif_transpose(raw)
        for key, name in pending.items():
            copy = source.copy()
            copy.thumbnail((SIZES[key], SIZES[key]), Image.Resampling.LANCZOS)
            buffer = BytesIO()
            copy.save(buffer, "WEBP", quality=85, method=4)
            if buffer.tell() < field.size:
                field.storage.save(name, ContentFile(buffer.getvalue()))
                count += 1
    return count
