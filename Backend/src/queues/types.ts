import { Processor, RepeatOptions } from "bullmq"

export interface TaskWork {
	handler: Processor
	name: string
}

export type BackgroundWork = TaskWork & {
	repeat: RepeatOptions
}

