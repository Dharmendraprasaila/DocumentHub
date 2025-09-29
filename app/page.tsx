export default function HomePage() {
  return (
    <div className="flex flex-col items-center justify-center h-[80vh] text-center space-y-6">
      <h1 className="text-4xl font-bold">📚 Welcome to DocuShare</h1>
      <p className="text-lg text-gray-600 dark:text-gray-300 max-w-xl">
        Upload, manage, and share your notes, exam papers, and documents securely.
      </p>

      <div className="flex gap-4 mt-6">
        <a
          href="/documents"
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          View Documents
        </a>
        <a
          href="/upload"
          className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
        >
          Upload Document
        </a>
      </div>
    </div>
  );
}
