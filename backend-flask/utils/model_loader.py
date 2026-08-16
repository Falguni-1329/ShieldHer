import pickle, os
MODEL_DIR = os.path.join(os.path.dirname(__file__), "..", "models")

def load(name):
    with open(os.path.join(MODEL_DIR, name), "rb") as f:
        return pickle.load(f)
