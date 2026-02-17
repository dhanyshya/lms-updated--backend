import os
from langchain_community.document_loaders import PDFMinerLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS

# ----------------------------
# ROOT PATHS
# ----------------------------
NOTES_ROOT = "notes"
EMBEDDINGS_ROOT = "embeddings"

# ----------------------------
# EMBEDDING MODELpython create_embeddings.py

# ----------------------------
embeddings_model = HuggingFaceEmbeddings(
    model_name="sentence-transformers/all-MiniLM-L6-v2"
)

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=500,
    chunk_overlap=100
)

# ----------------------------
# MAIN PROCESS
# ----------------------------
def create_embeddings():
    for board in os.listdir(NOTES_ROOT):
        board_path = os.path.join(NOTES_ROOT, board)
        if not os.path.isdir(board_path):
            continue

        for class_name in os.listdir(board_path):
            class_path = os.path.join(board_path, class_name)
            if not os.path.isdir(class_path):
                continue

            for file in os.listdir(class_path):
                if not file.lower().endswith(".pdf"):
                    continue

                book_name = file.replace(".pdf", "")
                pdf_path = os.path.join(class_path, file)

                print(f"\n📘 Processing → {board} | {class_name} | {book_name}")

                # Load PDF
                loader = PDFMinerLoader(pdf_path)
                documents = loader.load()

                # Split text
                docs = text_splitter.split_documents(documents)

                # Create embeddings
                vector_store = FAISS.from_documents(docs, embeddings_model)

                # Save path
                save_path = os.path.join(
                    EMBEDDINGS_ROOT,
                    board,
                    class_name,
                    book_name
                )

                os.makedirs(save_path, exist_ok=True)
                vector_store.save_local(save_path)

                print(f"✅ Saved → {save_path}")

    print("\n🎉 All embeddings created successfully!")

# ----------------------------
# RUN
# ----------------------------
if __name__ == "__main__":
    create_embeddings()
