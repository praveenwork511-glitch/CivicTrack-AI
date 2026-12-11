"""Initialize CivicTrack AI dataset directories and session-based split helpers."""

from pathlib import Path

DATASET_STRUCTURE = {
    "road_damage": ["raw", "annotations", "train", "val", "test"],
    "waterlogging": ["raw", "masks", "train", "val", "test"],
    "garbage": ["raw", "annotations", "train", "val", "test"],
    "local_bengaluru": ["raw", "reviewed", "annotations"],
}


def create_dataset_dirs(root: Path = Path("datasets")) -> list[Path]:
    created: list[Path] = []
    for category, subdirs in DATASET_STRUCTURE.items():
        for sub in subdirs:
            target = root / category / sub
            target.mkdir(parents=True, exist_ok=True)
            created.append(target)
    return created


if __name__ == "__main__":
    paths = create_dataset_dirs()
    print(f"Initialized {len(paths)} dataset directories under ./datasets/")
