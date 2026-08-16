# convert_model.py — Helper script to convert model.h5 to TensorFlow.js format
import os
import sys

def convert():
    model_path = "model.h5"
    output_dir = "frontend/public/models/tfjs_model"

    if not os.path.exists(model_path):
        print(f"❌ Error: Could not find '{model_path}' in current directory.")
        print("Please place your trained 'model.h5' file in this folder and run again.")
        return

    print(f"🔄 Converting '{model_path}' to TensorFlow.js format...")

    try:
        import tensorflow as tf
        import tensorflowjs as tfjs
    except ImportError:
        print("Installing tensorflowjs...")
        os.system(f"{sys.executable} -m pip install tensorflowjs tensorflow")
        import tensorflow as tf
        import tensorflowjs as tfjs

    model = tf.keras.models.load_model(model_path)
    tfjs.converters.save_keras_model(model, output_dir)

    print(f"✅ Success! TensorFlow.js model saved to: {output_dir}")
    print("Files created: model.json and group1-shard1of1.bin")

if __name__ == "__main__":
    convert()
