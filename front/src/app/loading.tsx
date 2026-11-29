import { Skeleton } from "@/components/arc/skeleton/skeleton";

import styles from "./loading.module.css";

export default function Loading() {
    return (
        <main className={styles.page}>
            <Skeleton lines={2} />
            <Skeleton lines={6} />
        </main>
    );
}
