import Link from 'next/link'

export default function ForbiddenPage() {
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-950 flex flex-col justify-center items-center px-6 py-12 text-stone-900 dark:text-stone-100">
      <div className="max-w-md w-full text-center space-y-6 bg-white dark:bg-stone-900 p-8 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-50 text-red-600 font-medium text-lg">
          403
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-medium tracking-tight text-stone-900 dark:text-white">
            Akses Ditolak
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            Akun Anda tidak memiliki hak akses admin untuk membuka halaman ini. Silakan kembali ke halaman utama atau hubungi administrator.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="w-full inline-flex justify-center items-center px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-stone-900 dark:bg-stone-100 dark:text-stone-900 hover:bg-stone-700 dark:hover:bg-white transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </main>
  )
}
