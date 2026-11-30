"""Machine-learning pipeline for the eight forensic-sketch face components.

Layout
------
``registry``      per-module metadata and JSON config loading
``imaging``       decode, ink masking, content crop, canvas letterbox
``data``          sample table, canonical cache, augmentation, loaders
``augment``       (in ``data``) topology-preserving train-time transforms
``models``        shared encoder plus eight binary heads
``metrics``       per-head and macro scoring, threshold tuning
``train``         joint training and single-head fine-tuning
``evaluate``      checkpoint evaluation and five-fold cross-validation
``predict``       inference on new images
``baseline``      classical HOG + SVM reference
``derive_canvas`` regenerates the per-module configs from the data

Entry points
------------
``python ml/train.py``                 train all modules jointly
``python ml/train.py --module nose``   train or fine-tune one head
``python ml/evaluate.py``              score a checkpoint, optionally k-fold
``python ml/predict.py --module nose IMAGE``
``python ml/baseline.py``              classical comparison
"""

__all__ = [
    "augment",
    "baseline",
    "data",
    "derive_canvas",
    "evaluate",
    "imaging",
    "metrics",
    "models",
    "predict",
    "registry",
    "train",
]
