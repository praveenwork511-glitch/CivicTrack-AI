"""Train RoadWatch AI (YOLOv8) on RDD2022 India subset."""

import argparse
from pathlib import Path


def train(data_yaml: str, model_weights: str, epochs: int, imgsz: int, batch: int) -> None:
    from ultralytics import YOLO

    model = YOLO(model_weights)
    results = model.train(
        data=data_yaml,
        epochs=epochs,
        imgsz=imgsz,
        batch=batch,
        project="models/weights",
        name="roadwatch_rdd2022",
    )
    print("Training complete:", results)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train RoadWatch AI")
    parser.add_argument("--data", type=str, default="datasets/road_damage/data.yaml")
    parser.add_argument("--weights", type=str, default="yolov8n.pt")
    parser.add_argument("--epochs", type=int, default=50)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=16)
    args = parser.parse_args()

    if not Path(args.data).exists():
        print(f"Dataset config not found: {args.data}. Prepare RDD2022 first.")
    else:
        train(args.data, args.weights, args.epochs, args.imgsz, args.batch)
