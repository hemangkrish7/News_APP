package in.ga.learner;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.TimeUnit;

public final class RefreshJob extends JobService {
    private static final int JOB = 1407;
    private Thread worker;

    static boolean schedule(Context context) {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler == null) return false;
        if (scheduler.getPendingJob(JOB) != null) return true;
        JobInfo job = new JobInfo.Builder(JOB, new ComponentName(context, RefreshJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .setPeriodic(TimeUnit.DAYS.toMillis(1))
            .build();
        return scheduler.schedule(job) == JobScheduler.RESULT_SUCCESS;
    }

    @Override public boolean onStartJob(JobParameters params) {
        if (NewsStore.running.get()) return false;
        worker = new Thread(() -> {
            boolean retry = false;
            try {
                NewsStore.get(this).refresh();
            } catch (Exception unavailable) {
                retry = true;
            }
            final Thread task = Thread.currentThread();
            final boolean failed = retry;
            new Handler(Looper.getMainLooper()).post(() -> {
                if (worker == task) {
                    worker = null;
                    jobFinished(params, failed);
                }
            });
        }, "Daily brief");
        worker.start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) {
        if (worker != null) worker.interrupt();
        worker = null;
        return true;
    }
}
