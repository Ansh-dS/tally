'use server'

import { verifyPassword } from '@/lib/utils/hash'
import { ResponseRow } from '@/containers/feedback/ResponsePage'
import { prismaClient } from '@db/client'
import { cookies, headers } from 'next/headers'
import { handleQueryError } from '@/lib/db/query-error'
import redisClient from '@/lib/redis/redis-connection'

interface unlockFormInputs {
  enteredPass: string
  hashedPassword: string
}

export async function handleUnlock({
  enteredPass,
  hashedPassword,
}: unlockFormInputs): Promise<boolean> {
  try {
    const isPassCorrect = await verifyPassword(enteredPass, hashedPassword)
    console.log('Password verification result:', isPassCorrect)
    return isPassCorrect
  } catch (err) {
    console.error('Error verifying password in Server Action:', err)
    throw err
  }
}

interface storeUserResponse {
  answers: ResponseRow
  formId: string
  visitorId: string
}

export async function submitUserResponse({
  answers,
  formId,
  visitorId,
}: storeUserResponse) {
  /*
    ipAddress
    userAgent
    formId
    */
  // 1. Read browser metadata and cookies from the incoming request.
  const requestHeaders = await headers()
  const userAgent = requestHeaders.get('user-agent') || 'Unknown Browser'
  const forwardedFor = requestHeaders.get('x-forwarded-for')
  const cookieStore = await cookies()
  const ipAddress = forwardedFor
    ? forwardedFor.split(',')[0].trim()
    : requestHeaders.get('x-real-ip') || '127.0.0.1'

  try {
    // 2. Save the submitted response in PostgreSQL.
    const createdResponse = await prismaClient.response.create({
      data: {
        data: answers,
        formId,
        ipAddress,
        userAgent,
      },
    })

    // 3. Upsert the visitor row as submitted in case the delayed sync worker has not created it yet.
    const updatedVisitor = await prismaClient.formVisitor.upsert({
      where: {
        formId_visitorId: {
          formId,
          visitorId,
        },
      },
      update: {
        hasSubmitted: true,
      },
      create: {
        formId,
        visitorId,
        userAgent,
        hasSubmitted: true,
      },
    })

    // 4. Clear the Redis cache and visitor cookie so the user can submit another response later.
    if (createdResponse && updatedVisitor) {
      await redisClient.del(`store:visitor:${visitorId}`)
      cookieStore.delete('visitor')

      return { status: 'success', message: 'form submit Successfully' }
    }

    return { status: 'error', message: 'Failed to submit form response.' }
  } catch (err) {
    const queryError = handleQueryError(
      err,
      'app/(public)/f/[formId]?whatHappen=Cant store user response.'
    )
    return {
      status: 'error',
      message: queryError.message || 'Failed to submit form response.',
    }
  }
}
