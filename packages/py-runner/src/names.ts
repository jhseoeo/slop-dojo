// 파일 이름의 규칙. 테스트는 pytest가 찾는 test_*.py다.
const FILE_NAME = /^[a-z][a-z0-9_]*\.py$/

export const isFileName = (name: string): boolean => FILE_NAME.test(name)
export const isTestFile = (name: string): boolean => name.startsWith('test_') && name.endsWith('.py')
