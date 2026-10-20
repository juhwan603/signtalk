import {test,expect} from '@playwright/test';
async function start(page:import('@playwright/test').Page){await page.goto('/');await page.getByRole('button',{name:'Let’s explore',exact:true}).click();await expect(page.getByTestId('sign-card')).toBeVisible();}
test('onboarding, detail, swipe button, persistence, Korean UI',async({page})=>{
 await start(page);await page.getByTestId('sign-card').click();await expect(page.getByRole('dialog')).toBeVisible();await expect(page.getByRole('heading',{name:'restaurant',exact:true})).toBeVisible();await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Study again',exact:true}).click();await expect(page.getByTestId('sign-card')).not.toContainText('식당');
 await page.reload();await expect(page.getByTestId('sign-card')).not.toContainText('식당');await page.getByRole('link',{name:'My journey',exact:true}).click();
 await page.getByLabel('App language').selectOption('ko');await expect(page.getByRole('heading',{name:'나의 학습 여정'})).toBeVisible();
});
test('quiz answer locks and saves a complete round once',async({page})=>{
 await start(page);await page.getByRole('button',{name:'Got it',exact:true}).click();await page.getByRole('link',{name:'Quiz',exact:true}).click();await page.getByRole('button',{name:'Start challenge'}).click();
 await page.locator('.option').first().click();await expect(page.locator('.option').first()).toBeDisabled();await page.getByRole('button',{name:'See results'}).click();
 await expect(page.getByRole('heading',{name:/decoded!/})).toBeVisible();
 const quiz=await page.evaluate(()=>JSON.parse(localStorage.getItem('signtalk.state.v1')!).quizzes);expect(quiz).toHaveLength(1);expect(quiz[0].total).toBe(1);
});
test('large text persists and the layout stays inside a narrow screen',async({page})=>{
 await page.setViewportSize({width:360,height:780});await start(page);await page.getByRole('link',{name:'My journey',exact:true}).click();await page.getByLabel('Larger text').check();await expect(page.locator('html')).toHaveClass(/large-text/);await page.reload();await expect(page.getByLabel('Larger text')).toBeChecked();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
