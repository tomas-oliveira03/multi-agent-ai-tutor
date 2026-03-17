import { Job } from "bullmq"
import { TaskWork } from "@/queues/types"
import { tasksQueue, BASE_OPTIONS } from "../queue"

const SEND_INSPECT = 'send-inspect' as const

export const sendInspect = async (items: any[]) => {
	await tasksQueue.add(SEND_INSPECT, {
		items
	}, BASE_OPTIONS)
}

// Responsible for inspecting multiple items, given urls
const handleInspect = async (job: Job) => {
	const { items } = job.data



	return
}


export const inspect: TaskWork = {
	name: SEND_INSPECT,
	handler: handleInspect
}
