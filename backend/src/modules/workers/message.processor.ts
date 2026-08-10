import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('message')
export class MessageProcessor extends WorkerHost {
  async process(job: Job<any>): Promise<any> {
    console.log('Processing message job:', job.data);
    // TODO: envoyer via InstagramService
    return { success: true };
  }
}
