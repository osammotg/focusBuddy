import { defineField, defineType } from 'sanity'

export const sessionType = defineType({
    name: 'session',
    title: 'Session',
    type: 'document',
    fields: [
        defineField({
            name: 'userId',
            type: 'string',
            title: 'User ID',
            readOnly: true,
        }),
        defineField({
            name: 'sessionId',
            type: 'string',
            title: 'Session ID',
            readOnly: true,
        }),
        defineField({
            name: 'startTime',
            type: 'datetime',
            title: 'Start Time',
        }),
        defineField({
            name: 'endTime',
            type: 'datetime',
            title: 'End Time',
        }),
        defineField({
            name: 'durationSec',
            type: 'number',
            title: 'Duration (Seconds)',
        }),
        defineField({
            name: 'focusScore',
            type: 'number',
            title: 'Focus Score',
            validation: (rule) => rule.min(0).max(100),
        }),
        defineField({
            name: 'stats',
            type: 'object',
            title: 'Detailed Stats',
            fields: [
                defineField({ name: 'focusedTime', type: 'number', title: 'Focused Time (ms)' }),
                defineField({ name: 'distractedTime', type: 'number', title: 'Distracted Time (ms)' }),
                defineField({ name: 'phoneTime', type: 'number', title: 'Phone Time (ms)' }),
                defineField({ name: 'absentTime', type: 'number', title: 'Absent Time (ms)' }),
            ],
        }),
    ],
    preview: {
        select: {
            title: 'startTime',
            subtitle: 'focusScore',
        },
        prepare(selection) {
            const { title, subtitle } = selection
            return {
                title: new Date(title).toLocaleString(),
                subtitle: `Score: ${subtitle}%`,
            }
        },
    },
})
