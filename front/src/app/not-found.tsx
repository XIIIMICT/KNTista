import Link from "next/link";

import styles from "./status.module.css";

export default function NotFound() {
    return (
        <main className={styles.page}>
            <section className={styles.card}>
                <h1 className={styles.title}>Страница не найдена</h1>
                <p className={styles.detail}>Проверьте адрес или вернитесь на главную страницу.</p>
                <Link className={styles.link} href="/">
                    На главную
                </Link>
            </section>
        </main>
    );
}
